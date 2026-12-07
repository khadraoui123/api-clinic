<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function __construct($resource, protected bool $minimal = false)
    {
        parent::__construct($resource);
    }

    /**
     * Return a lightweight user representation (id + name only).
     */
    public static function minimal($resource): self
    {
        return new self($resource, true);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        if ($this->minimal) {
            return [
                'id' => $this->id,
                'name' => $this->name,
            ];
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'roles' => $this->resource->getRoleNames()->toArray(),
            'doctor' => $this->when(
                $this->resource->relationLoaded('doctor') && $this->resource->doctor !== null,
                fn () => new DoctorResource($this->resource->doctor),
            ),
            'patient' => $this->when(
                $this->resource->relationLoaded('patient') && $this->resource->patient !== null,
                fn () => new PatientResource($this->resource->patient),
            ),
        ];
    }
}
