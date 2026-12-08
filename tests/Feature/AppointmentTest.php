<?php

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('allows patient to create appointment with available doctor', function () {
    $doctorUser = User::factory()->create();
    $doctorUser->assignRole('doctor');
    $doctor = Doctor::factory()->for($doctorUser)->create();

    $patientUser = User::factory()->create();
    $patientUser->assignRole('patient');
    $patient = Patient::factory()->for($patientUser)->create();

    Sanctum::actingAs($patientUser);

    $response = $this->postJson('/api/appointments', [
        'doctor_id' => $doctor->id,
        'scheduled_at' => now()->addDay()->toDateTimeString(),
        'duration_minutes' => 30,
        'notes' => 'Routine check-up',
    ]);

    $response->assertCreated()
        ->assertJsonStructure([
            'data' => [
                'id',
                'scheduled_at',
                'duration_minutes',
                'status',
                'notes',
                'doctor' => ['id', 'specialty', 'license_number', 'user' => ['id', 'name']],
                'patient' => ['id', 'date_of_birth', 'blood_type', 'user' => ['id']],
            ],
        ]);

    $this->assertDatabaseHas('appointments', [
        'doctor_id' => $doctor->id,
        'patient_id' => $patient->id,
        'status' => 'pending',
    ]);
});

it('rejects appointment when doctor has conflict', function () {
    $doctorUser = User::factory()->create();
    $doctorUser->assignRole('doctor');
    $doctor = Doctor::factory()->for($doctorUser)->create();

    $patientUser = User::factory()->create();
    $patientUser->assignRole('patient');
    $patient = Patient::factory()->for($patientUser)->create();

    $start = now()->addDays(2)->startOfHour();

    Appointment::factory()->create([
        'doctor_id' => $doctor->id,
        'patient_id' => $patient->id,
        'scheduled_at' => $start,
        'duration_minutes' => 60,
        'status' => AppointmentStatus::Confirmed,
    ]);

    Sanctum::actingAs($patientUser);

    $response = $this->postJson('/api/appointments', [
        'doctor_id' => $doctor->id,
        'scheduled_at' => $start->copy()->addMinutes(30)->toDateTimeString(),
        'duration_minutes' => 30,
    ]);

    $response->assertStatus(409)
        ->assertJson([
            'message' => 'Doctor is not available at this time',
            'code' => 'DOCTOR_UNAVAILABLE',
        ]);

    $this->assertDatabaseCount('appointments', 1);
});

it('scopes appointments for doctor', function () {
    $doctorOneUser = User::factory()->create();
    $doctorOneUser->assignRole('doctor');
    $doctorOne = Doctor::factory()->for($doctorOneUser)->create();

    $doctorTwoUser = User::factory()->create();
    $doctorTwoUser->assignRole('doctor');
    $doctorTwo = Doctor::factory()->for($doctorTwoUser)->create();

    $patientOneUser = User::factory()->create();
    $patientOneUser->assignRole('patient');
    $patientOne = Patient::factory()->for($patientOneUser)->create();

    $patientTwoUser = User::factory()->create();
    $patientTwoUser->assignRole('patient');
    $patientTwo = Patient::factory()->for($patientTwoUser)->create();

    $ownAppointment = Appointment::factory()->create([
        'doctor_id' => $doctorOne->id,
        'patient_id' => $patientOne->id,
        'status' => AppointmentStatus::Pending,
    ]);

    Appointment::factory()->create([
        'doctor_id' => $doctorTwo->id,
        'patient_id' => $patientTwo->id,
        'status' => AppointmentStatus::Pending,
    ]);

    Sanctum::actingAs($doctorOneUser);

    $this->getJson('/api/appointments')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $ownAppointment->id)
        ->assertJsonPath('data.0.doctor.id', $doctorOne->id);
});

it('scopes appointments for patient', function () {
    $doctorOneUser = User::factory()->create();
    $doctorOneUser->assignRole('doctor');
    $doctorOne = Doctor::factory()->for($doctorOneUser)->create();

    $doctorTwoUser = User::factory()->create();
    $doctorTwoUser->assignRole('doctor');
    $doctorTwo = Doctor::factory()->for($doctorTwoUser)->create();

    $patientOneUser = User::factory()->create();
    $patientOneUser->assignRole('patient');
    $patientOne = Patient::factory()->for($patientOneUser)->create();

    $patientTwoUser = User::factory()->create();
    $patientTwoUser->assignRole('patient');
    $patientTwo = Patient::factory()->for($patientTwoUser)->create();

    $ownAppointment = Appointment::factory()->create([
        'doctor_id' => $doctorOne->id,
        'patient_id' => $patientOne->id,
        'status' => AppointmentStatus::Pending,
    ]);

    Appointment::factory()->create([
        'doctor_id' => $doctorTwo->id,
        'patient_id' => $patientTwo->id,
        'status' => AppointmentStatus::Pending,
    ]);

    Sanctum::actingAs($patientOneUser);

    $this->getJson('/api/appointments')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $ownAppointment->id)
        ->assertJsonPath('data.0.patient.id', $patientOne->id)
        ->assertJsonMissingPath('data.0.patient.user.name');
});

it('forbids patient from confirming appointment', function () {
    $doctorUser = User::factory()->create();
    $doctorUser->assignRole('doctor');
    $doctor = Doctor::factory()->for($doctorUser)->create();

    $patientUser = User::factory()->create();
    $patientUser->assignRole('patient');
    $patient = Patient::factory()->for($patientUser)->create();

    $appointment = Appointment::factory()->create([
        'doctor_id' => $doctor->id,
        'patient_id' => $patient->id,
        'status' => AppointmentStatus::Pending,
    ]);

    Sanctum::actingAs($patientUser);

    $this->patchJson("/api/appointments/{$appointment->id}/confirm")
        ->assertForbidden();

    $this->assertDatabaseHas('appointments', [
        'id' => $appointment->id,
        'status' => 'pending',
    ]);
});
