<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'admin.sewakit@telkomuniversity.ac.id'],
            [
                'name' => 'Admin SewaKit',
                'nim' => null,
                'phone' => '081200000001',
                'password' => 'password123',
                'role' => 'admin',
            ]
        );

        $student = User::firstOrCreate(
            ['email' => 'azriel@student.telkomuniversity.ac.id'],
            [
                'name' => 'Azriel Raihan',
                'nim' => '103032400010',
                'phone' => '081234567890',
                'password' => 'password123',
                'role' => 'mahasiswa',
            ]
        );
        HandoverSeeder::verifyCampus($student);
    }
}