<?php

use App\Http\Controllers\AppointmentController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DoctorController;
use App\Http\Controllers\PatientController;
use App\Http\Controllers\PrescriptionController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);

    Route::get('/doctors', [DoctorController::class, 'index']);

    Route::get('/appointments', [AppointmentController::class, 'index']);

    Route::post('/appointments', [AppointmentController::class, 'store'])
        ->middleware('role:patient|receptionist');

    Route::patch('/appointments/{appointment}/confirm', [AppointmentController::class, 'confirm'])
        ->middleware('role:doctor|receptionist');

    Route::post('/appointments/{appointment}/prescriptions', [PrescriptionController::class, 'store'])
        ->middleware('role:doctor');

    Route::get('/patients/{patient}/history', [PatientController::class, 'history'])
        ->middleware('role:doctor|admin');

    Route::delete('/appointments/{appointment}', [AppointmentController::class, 'destroy'])
        ->middleware('role:admin');
});
