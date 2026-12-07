<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Exceptions\DoctorUnavailableException;
use App\Http\Requests\StoreAppointmentRequest;
use App\Http\Resources\AppointmentResource;
use App\Models\Appointment;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class AppointmentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Appointment::class);

        $user = $request->user();

        $query = Appointment::query()->with(['doctor.user', 'patient.user']);

        if ($user->hasAnyRole(['admin', 'receptionist'])) {
            // Admins and receptionists can see every appointment.
        } elseif ($user->hasRole('doctor')) {
            $query->whereHas('doctor', fn ($doctorQuery) => $doctorQuery->where('user_id', $user->id));
        } elseif ($user->hasRole('patient')) {
            $query->whereHas('patient', fn ($patientQuery) => $patientQuery->where('user_id', $user->id));
        } else {
            $query->whereRaw('1 = 0');
        }

        return AppointmentResource::collection(
            $query->orderBy('scheduled_at')->get()
        );
    }

    public function store(StoreAppointmentRequest $request): \Illuminate\Http\JsonResponse
    {
        $this->authorize('create', Appointment::class);

        $data = $request->validated();
        $user = $request->user();

        $patientId = $user->hasRole('patient')
            ? $user->patient?->id
            : ($data['patient_id'] ?? null);

        if (! $patientId) {
            throw ValidationException::withMessages([
                'patient_id' => ['A patient must be specified for this appointment.'],
            ]);
        }

        $scheduledAt = Carbon::parse($data['scheduled_at']);
        $duration = (int) ($data['duration_minutes'] ?? 30);

        if ($this->hasConflict((int) $data['doctor_id'], $scheduledAt, $duration)) {
            throw new DoctorUnavailableException();
        }

        $appointment = Appointment::create([
            'doctor_id' => $data['doctor_id'],
            'patient_id' => $patientId,
            'scheduled_at' => $scheduledAt,
            'duration_minutes' => $duration,
            'status' => AppointmentStatus::Pending,
            'notes' => $data['notes'] ?? null,
        ]);

        $appointment->load(['doctor.user', 'patient.user']);

        return (new AppointmentResource($appointment))
            ->response()
            ->setStatusCode(201);
    }

    public function confirm(Appointment $appointment): AppointmentResource
    {
        $this->authorize('confirm', $appointment);

        $appointment->update(['status' => AppointmentStatus::Confirmed]);

        $appointment->load(['doctor.user', 'patient.user']);

        return new AppointmentResource($appointment);
    }

    public function destroy(Appointment $appointment): Response
    {
        $this->authorize('delete', $appointment);

        $appointment->delete();

        return response()->noContent();
    }

    /**
     * The overlap formula is:
     * new start < existing start + existing duration
     * AND new start + new duration > existing start.
     */
    private function hasConflict(int $doctorId, CarbonInterface $start, int $duration): bool
    {
        $end = $start->copy()->addMinutes($duration);

        return Appointment::query()
            ->where('doctor_id', $doctorId)
            ->whereIn('status', [
                AppointmentStatus::Pending->value,
                AppointmentStatus::Confirmed->value,
            ])
            ->where('scheduled_at', '<', $end)
            ->get()
            ->contains(function (Appointment $appointment) use ($start): bool {
                return $appointment->scheduled_at
                    ->copy()
                    ->addMinutes($appointment->duration_minutes)
                    ->greaterThan($start);
            });
    }
}
