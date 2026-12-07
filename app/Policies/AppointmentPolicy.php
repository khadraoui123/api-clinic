<?php

namespace App\Policies;

use App\Models\Appointment;
use App\Models\User;

class AppointmentPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Appointment $appointment): bool
    {
        if ($user->hasAnyRole(['admin', 'receptionist'])) {
            return true;
        }

        if ($user->hasRole('doctor')) {
            return $appointment->doctor?->user_id === $user->id;
        }

        if ($user->hasRole('patient')) {
            return $appointment->patient?->user_id === $user->id;
        }

        return false;
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole(['patient', 'receptionist']);
    }

    public function confirm(User $user, Appointment $appointment): bool
    {
        if ($user->hasRole('receptionist')) {
            return true;
        }

        return $user->hasRole('doctor')
            && $appointment->doctor?->user_id === $user->id;
    }

    public function delete(User $user, Appointment $appointment): bool
    {
        return $user->hasRole('admin');
    }

    /**
     * A doctor may prescribe on their own appointments. The "confirmed"
     * business rule is enforced in the controller so it can return the
     * dedicated APPOINTMENT_NOT_CONFIRMED error code.
     */
    public function prescribe(User $user, Appointment $appointment): bool
    {
        return $user->hasRole('doctor')
            && $appointment->doctor?->user_id === $user->id;
    }
}
