<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'date_of_birth' => $this->date_of_birth?->toDateString(),
            'blood_type' => $this->blood_type,
            'user' => $this->when(
                $this->resource->relationLoaded('user') && $this->resource->user !== null,
                fn () => UserResource::minimal($this->resource->user),
            ),
        ];
    }
}
