<?php

namespace App\Http\Controllers;

use App\Http\Resources\AppointmentResource;
use App\Http\Resources\PatientResource;
use App\Http\Resources\PrescriptionResource;
use App\Models\Patient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PatientController extends Controller
{
    public function history(Request $request, Patient $patient): JsonResponse
    {
        abort_unless(
            $request->user()?->hasAnyRole(['admin', 'doctor']),
            403
        );

        $patient->load([
            'user',
            'appointments.doctor.user',
            'appointments.patient.user',
            'appointments.prescription.doctor.user',
        ]);

        $appointments = $patient->appointments->sortBy('scheduled_at')->values();

        $prescriptions = $appointments
            ->pluck('prescription')
            ->filter()
            ->values();

        return response()->json([
            'patient' => (new PatientResource($patient))->resolve($request),
            'appointments' => AppointmentResource::collection($appointments)->resolve($request),
            'prescriptions' => PrescriptionResource::collection($prescriptions)->resolve($request),
        ]);
    }
}
