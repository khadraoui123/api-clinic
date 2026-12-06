<?php

namespace Database\Factories;

use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Prescription;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Prescription>
 */
class PrescriptionFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'appointment_id' => Appointment::factory(),
            'doctor_id' => Doctor::factory(),
            'medication' => fake()->randomElement([
                'Amoxicillin',
                'Ibuprofen',
                'Metformin',
                'Omeprazole',
                'Paracetamol',
            ]),
            'dosage' => fake()->randomElement([
                '250 mg twice daily',
                '500 mg three times daily',
                '5 mg once daily',
                '10 mg once daily',
            ]),
            'instructions' => fake()->optional()->sentence(),
        ];
    }
}
