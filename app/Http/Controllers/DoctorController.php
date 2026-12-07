<?php

namespace App\Http\Controllers;

use App\Http\Resources\DoctorResource;
use App\Models\Doctor;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class DoctorController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Doctor::query()->with('user');

        if ($request->filled('specialty')) {
            $specialty = $request->string('specialty')->toString();

            $query->where('specialty', 'like', "%{$specialty}%");
        }

        return DoctorResource::collection(
            $query->orderBy('specialty')->get()
        );
    }
}
