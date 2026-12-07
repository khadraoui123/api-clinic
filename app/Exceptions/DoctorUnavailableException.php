<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DoctorUnavailableException extends Exception
{
    public function __construct(string $message = 'Doctor is not available at this time')
    {
        parent::__construct($message);
    }

    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => 'DOCTOR_UNAVAILABLE',
        ], 409);
    }
}
