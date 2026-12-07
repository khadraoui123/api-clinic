<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Exceptions\AppointmentNotConfirmedException;
use App\Http\Requests\StorePrescriptionRequest;
use App\Http\Resources\PrescriptionResource;
use App\Models\Appointment;
use Illuminate\Http\JsonResponse;

class PrescriptionController extends Controller
{
    public function store(StorePrescriptionRequest $request, Appointment $appointment): JsonResponse
    {
        $this->authorize('prescribe', $appointment);

        if ($appointment->status !== AppointmentStatus::Confirmed) {
            throw new AppointmentNotConfirmedException();
        }

        $data = $request->validated();

        $prescription = $appointment->prescription()->create([
            'doctor_id' => $appointment->doctor_id,
            'medication' => $data['medication'],
            'dosage' => $data['dosage'],
            'instructions' => $data['instructions'] ?? null,
        ]);

        $prescription->load('doctor.user');

        return (new PrescriptionResource($prescription))
            ->response()
            ->setStatusCode(201);
    }
}
