<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AppointmentNotConfirmedException extends Exception
{
    public function __construct(string $message = 'Prescriptions can only be created for confirmed appointments')
    {
        parent::__construct($message);
    }

    public function render(Request $request): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => 'APPOINTMENT_NOT_CONFIRMED',
        ], 403);
    }
}
