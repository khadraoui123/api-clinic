<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DoctorResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'specialty' => $this->specialty,
            'license_number' => $this->license_number,
            'user' => $this->when(
                $this->resource->relationLoaded('user') && $this->resource->user !== null,
                fn () => UserResource::minimal($this->resource->user),
            ),
        ];
    }
}
