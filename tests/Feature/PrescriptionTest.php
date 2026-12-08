<?php

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('allows doctor to prescribe for own confirmed appointment', function () {
    $doctorUser = User::factory()->create();
    $doctorUser->assignRole('doctor');
    $doctor = Doctor::factory()->for($doctorUser)->create();

    $patientUser = User::factory()->create();
    $patientUser->assignRole('patient');
    $patient = Patient::factory()->for($patientUser)->create();

    $appointment = Appointment::factory()->create([
        'doctor_id' => $doctor->id,
        'patient_id' => $patient->id,
        'status' => AppointmentStatus::Confirmed,
    ]);

    Sanctum::actingAs($doctorUser);

    $response = $this->postJson("/api/appointments/{$appointment->id}/prescriptions", [
        'medication' => 'Amoxicillin',
        'dosage' => '500 mg three times daily',
        'instructions' => 'Take after meals for 7 days.',
    ]);

    $response->assertCreated()
        ->assertJsonStructure([
            'data' => [
                'id',
                'medication',
                'dosage',
                'instructions',
                'doctor' => ['id', 'specialty', 'license_number', 'user' => ['id', 'name']],
            ],
        ]);

    $this->assertDatabaseHas('prescriptions', [
        'appointment_id' => $appointment->id,
        'doctor_id' => $doctor->id,
        'medication' => 'Amoxicillin',
    ]);
});

it('forbids doctor from prescribing for pending appointment', function () {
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

    Sanctum::actingAs($doctorUser);

    $this->postJson("/api/appointments/{$appointment->id}/prescriptions", [
        'medication' => 'Amoxicillin',
        'dosage' => '500 mg three times daily',
    ])->assertStatus(403)
        ->assertJson([
            'code' => 'APPOINTMENT_NOT_CONFIRMED',
        ]);

    $this->assertDatabaseCount('prescriptions', 0);
});

it('forbids doctor from prescribing for another doctor appointment', function () {
    $ownerUser = User::factory()->create();
    $ownerUser->assignRole('doctor');
    $owner = Doctor::factory()->for($ownerUser)->create();

    $otherUser = User::factory()->create();
    $otherUser->assignRole('doctor');
    Doctor::factory()->for($otherUser)->create();

    $patientUser = User::factory()->create();
    $patientUser->assignRole('patient');
    $patient = Patient::factory()->for($patientUser)->create();

    $appointment = Appointment::factory()->create([
        'doctor_id' => $owner->id,
        'patient_id' => $patient->id,
        'status' => AppointmentStatus::Confirmed,
    ]);

    Sanctum::actingAs($otherUser);

    $this->postJson("/api/appointments/{$appointment->id}/prescriptions", [
        'medication' => 'Amoxicillin',
        'dosage' => '500 mg three times daily',
    ])->assertForbidden();

    $this->assertDatabaseCount('prescriptions', 0);
});
