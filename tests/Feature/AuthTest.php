<?php

use App\Models\Patient;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('logs in with valid credentials', function () {
    User::factory()->create([
        'email' => 'login@example.com',
        'password' => 'password',
    ]);

    $response = $this->postJson('/api/auth/login', [
        'email' => 'login@example.com',
        'password' => 'password',
    ]);

    $response->assertOk()
        ->assertJsonStructure([
            'token',
            'user' => ['id', 'name', 'email', 'phone', 'roles'],
        ]);

    expect($response->json('token'))->toBeString()->not->toBeEmpty();
});

it('fails login with wrong password', function () {
    User::factory()->create([
        'email' => 'login@example.com',
        'password' => 'password',
    ]);

    $this->postJson('/api/auth/login', [
        'email' => 'login@example.com',
        'password' => 'wrong-password',
    ])->assertStatus(422)
        ->assertJsonValidationErrors('email');
});

it('returns profile for authenticated user', function () {
    $user = User::factory()->create();
    $user->assignRole('patient');

    Patient::factory()->for($user)->create();

    Sanctum::actingAs($user);

    $this->getJson('/api/me')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                'id',
                'name',
                'email',
                'phone',
                'roles',
                'patient' => ['id', 'date_of_birth', 'blood_type', 'user' => ['id', 'name']],
            ],
        ])
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.roles.0', 'patient');
});
