<?php

namespace Database\Seeders;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(RoleSeeder::class);

        $admin = User::factory()->create([
            'name' => 'Sarah Admin',
            'email' => 'admin@clinic.test',
            'phone' => '+212600000001',
        ]);
        $admin->assignRole('admin');

        $receptionist = User::factory()->create([
            'name' => 'Rachid Receptionist',
            'email' => 'receptionist@clinic.test',
            'phone' => '+212600000002',
        ]);
        $receptionist->assignRole('receptionist');

        $doctorUser = User::factory()->create([
            'name' => 'Dr. Youssef Benali',
            'email' => 'doctor@clinic.test',
            'phone' => '+212600000003',
        ]);
        $doctorUser->assignRole('doctor');

        $doctor = Doctor::factory()->create([
            'user_id' => $doctorUser->id,
            'specialty' => 'Cardiology',
            'license_number' => 'MED-2026-0001',
        ]);

        $patientUser = User::factory()->create([
            'name' => 'Fatima Patient',
            'email' => 'patient@clinic.test',
            'phone' => '+212600000004',
        ]);
        $patientUser->assignRole('patient');

        $patient = Patient::factory()->create([
            'user_id' => $patientUser->id,
            'date_of_birth' => '1990-05-14',
            'blood_type' => 'O+',
        ]);

        $pendingAppointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'scheduled_at' => now()->addDays(2)->setTime(9, 0),
            'status' => AppointmentStatus::Pending,
            'notes' => 'First consultation for chest pain.',
        ]);

        $confirmedAppointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'scheduled_at' => now()->addDays(5)->setTime(14, 30),
            'status' => AppointmentStatus::Confirmed,
            'notes' => 'Follow-up consultation.',
        ]);

        $completedAppointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'scheduled_at' => now()->subDays(7)->setTime(10, 0),
            'status' => AppointmentStatus::Completed,
            'notes' => 'Annual cardiac check-up.',
        ]);

        Prescription::factory()->create([
            'appointment_id' => $confirmedAppointment->id,
            'doctor_id' => $doctor->id,
            'medication' => 'Amlodipine',
            'dosage' => '5 mg once daily',
            'instructions' => 'Take one tablet every morning with water.',
        ]);

        Prescription::factory()->create([
            'appointment_id' => $completedAppointment->id,
            'doctor_id' => $doctor->id,
            'medication' => 'Aspirin',
            'dosage' => '100 mg once daily',
            'instructions' => 'Take after dinner. Stop if unusual bleeding occurs.',
        ]);
    }
}
