<?php

namespace App\Http\Resources;

use App\Enums\AppointmentStatus;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AppointmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewer = $request->user();

        return [
            'id' => $this->id,
            'scheduled_at' => $this->scheduled_at?->toIso8601String(),
            'duration_minutes' => $this->duration_minutes,
            'status' => $this->status instanceof AppointmentStatus ? $this->status->value : $this->status,
            'notes' => $this->notes,
            'doctor' => $this->when(
                $this->resource->relationLoaded('doctor') && $this->resource->doctor !== null,
                fn () => new DoctorResource($this->resource->doctor),
            ),
            'patient' => $this->when(
                $this->resource->relationLoaded('patient') && $this->resource->patient !== null,
                function () use ($request, $viewer) {
                    $data = (new PatientResource($this->resource->patient))->resolve($request);

                    if (isset($data['user']) && $data['user'] instanceof JsonResource) {
                        $data['user'] = $data['user']->resolve($request);
                    }

                    if (! $viewer?->hasAnyRole(['admin', 'doctor', 'receptionist'])) {
                        unset($data['user']['name']);
                    }

                    return $data;
                },
            ),
        ];
    }
}
