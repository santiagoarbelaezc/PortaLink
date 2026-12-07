<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class SiteAndMessagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_save_and_read_their_private_and_public_site_contracts(): void
    {
        $user = User::factory()->create(['nombre' => 'Ana Estudiante']);
        $token = $user->createToken('site-test')->plainTextToken;
        $siteData = [
            'hero' => ['title' => 'Mi portafolio'],
            'sections' => [['type' => 'about', 'content' => 'Acerca de mí']],
        ];

        $this->withToken($token)
            ->postJson('/api/site/save', ['site_data' => $siteData])
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('slug', 'ana-estudiante-'.$user->id);

        Auth::forgetGuards();
        $this->withToken($token)
            ->getJson('/api/site/my')
            ->assertOk()
            ->assertJsonPath('site.user_id', $user->id)
            ->assertJsonPath('site.site_data.hero.title', 'Mi portafolio');

        Auth::forgetGuards();
        $this->getJson('/api/site/ana-estudiante-'.$user->id)
            ->assertOk()
            ->assertJsonPath('site.slug', 'ana-estudiante-'.$user->id)
            ->assertJsonPath('site.site_data.hero.title', 'Mi portafolio')
            ->assertJsonMissingPath('site.user_id');
    }

    public function test_site_routes_enforce_ownership_and_validate_site_data_size(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $ownerToken = $owner->createToken('site-owner')->plainTextToken;
        $otherToken = $otherUser->createToken('site-other')->plainTextToken;
        $this->withToken($ownerToken)
            ->postJson('/api/site/save', ['site_data' => ['hero' => ['name' => 'Propietario']]])
            ->assertOk();

        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/site/my')->assertNotFound();
        $this->withToken($otherToken)->postJson('/api/site/save', [])->assertUnprocessable();
        $this->withToken($otherToken)
            ->postJson('/api/site/save', ['site_data' => ['content' => str_repeat('x', 1024 * 1024 + 1)]])
            ->assertStatus(413);
        $this->getJson('/api/site/does-not-exist')->assertNotFound();
    }

    public function test_contact_form_accepts_legacy_aliases_and_preserves_response_contract(): void
    {
        $this->postJson('/api/messages/send', [
            'nombre' => 'Visitante',
            'correo' => 'visitante@gmail.com',
            'asunto' => 'Consulta',
            'mensaje' => 'Quiero conocer más sobre PortaLink.',
        ])->assertCreated()
            ->assertExactJson([
                'ok' => true,
                'message' => 'Mensaje enviado correctamente',
            ]);

        $this->assertDatabaseHas('contact_messages', [
            'name' => 'Visitante',
            'email' => 'visitante@gmail.com',
            'subject' => 'Consulta',
            'status' => 'UNREAD',
        ]);
        $this->getJson('/api/messages')->assertUnauthorized();
        $this->postJson('/api/messages', [
            'name' => 'Visitante',
            'email' => 'visitante@invalid.test',
            'message' => 'Este mensaje tiene longitud suficiente.',
        ])->assertUnprocessable();
    }

    public function test_only_administrators_can_list_update_and_delete_contact_messages(): void
    {
        $message = ContactMessage::create([
            'name' => 'Visitante',
            'email' => 'visitante@gmail.com',
            'subject' => 'Consulta',
            'message' => 'Mensaje de contacto privado',
            'status' => 'UNREAD',
        ]);
        $user = User::factory()->create(['rol' => 'usuario']);
        $admin = User::factory()->create(['rol' => 'administrador']);
        $userToken = $user->createToken('messages-user')->plainTextToken;
        $adminToken = $admin->createToken('messages-admin')->plainTextToken;

        $this->withToken($userToken)->getJson('/api/messages')->assertForbidden();
        Auth::forgetGuards();
        $this->withToken($adminToken)
            ->getJson('/api/messages')
            ->assertOk()
            ->assertJsonPath('0.id', $message->id)
            ->assertJsonPath('0.nombre', 'Visitante')
            ->assertJsonPath('0.status', 'unread');

        Auth::forgetGuards();
        $this->withToken($adminToken)
            ->putJson('/api/messages/'.$message->id.'/status', ['status' => 'RESPONDED'])
            ->assertOk()
            ->assertJsonPath('status', 'replied');
        $this->assertDatabaseHas('contact_messages', [
            'id' => $message->id,
            'status' => 'RESPONDED',
        ]);

        Auth::forgetGuards();
        $this->withToken($adminToken)
            ->putJson('/api/messages/'.$message->id.'/status', ['status' => 'unknown'])
            ->assertUnprocessable();
        Auth::forgetGuards();
        $this->withToken($adminToken)->deleteJson('/api/messages/'.$message->id)->assertOk();
        $this->assertDatabaseMissing('contact_messages', ['id' => $message->id]);
    }
}
