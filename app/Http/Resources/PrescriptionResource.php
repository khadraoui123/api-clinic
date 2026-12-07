<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PrescriptionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'medication' => $this->medication,
            'dosage' => $this->dosage,
            'instructions' => $this->instructions,
            'doctor' => $this->when(
                $this->resource->relationLoaded('doctor') && $this->resource->doctor !== null,
                fn () => new DoctorResource($this->resource->doctor),
            ),
        ];
    }
}
