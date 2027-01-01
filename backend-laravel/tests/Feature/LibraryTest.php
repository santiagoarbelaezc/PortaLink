<?php

namespace Tests\Feature;

use App\Models\LibraryFolder;
use App\Models\LibraryNotebook;
use App\Models\LibraryPage;
use App\Models\User;
use App\Services\Library\VaultCipher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LibraryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['library.vault_key' => 'library-test-key-with-sufficient-length-123456']);
    }

    public function test_page_content_is_encrypted_at_rest_and_decrypted_for_its_owner(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('library-test')->plainTextToken;

        $folder = $this->withToken($token)
            ->postJson('/api/library/folders', ['name' => 'Ciencias', 'user_id' => 9999])
            ->assertCreated()
            ->json('data');
        $this->assertSame($user->id, $folder['user_id']);
        $this->assertSame(0, $folder['order_index']);

        $notebook = $this->withToken($token)
            ->postJson('/api/library/notebooks', [
                'folder_id' => $folder['id'],
                'title' => 'Biología',
            ])
            ->assertCreated()
            ->json('data');
        $this->assertSame(0, $notebook['order_index']);

        $plaintext = 'Contenido confidencial de biblioteca';
        $page = $this->withToken($token)
            ->postJson('/api/library/pages', [
                'notebook_id' => $notebook['id'],
                'title' => 'Apunte privado',
                'content' => $plaintext,
                'tags' => 'célula',
            ])
            ->assertCreated()
            ->assertJsonPath('data.content', $plaintext)
            ->json('data');

        $stored = DB::table('notebook_pages')->where('id', $page['id'])->value('content');
        $this->assertStringStartsWith('ENCv1:', $stored);
        $this->assertStringNotContainsString($plaintext, $stored);

        $this->withToken($token)
            ->getJson('/api/library/pages?notebook_id='.$notebook['id'])
            ->assertOk()
            ->assertJsonPath('data.0.content', $plaintext);
        $this->withToken($token)
            ->getJson('/api/library/folders')
            ->assertOk()
            ->assertJsonPath('data.0.notebook_count', 1)
            ->assertJsonPath('data.0.pages_count', 1);
    }

    public function test_owner_can_reorder_update_and_delete_library_resources(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('library-lifecycle')->plainTextToken;
        $folderA = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'A',
            'order_index' => 0,
        ]);
        $folderB = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'B',
            'order_index' => 1,
        ]);

        $this->withToken($token)
            ->putJson('/api/library/folders/reorder', ['ordered_ids' => [$folderB->id, $folderA->id]])
            ->assertOk()
            ->assertJsonPath('message', 'Orden de carpetas actualizado exitosamente');
        $this->withToken($token)
            ->putJson('/api/library/folders/'.$folderA->id, ['name' => 'Actualizada'])
            ->assertOk()
            ->assertJsonPath('data.name', 'Actualizada');

        $notebook = $this->withToken($token)
            ->postJson('/api/library/notebooks', [
                'folder_id' => $folderA->id,
                'title' => 'Prueba',
            ])
            ->assertCreated()
            ->json('data');
        $this->withToken($token)
            ->putJson('/api/library/notebooks/reorder', ['ordered_ids' => [$notebook['id']]])
            ->assertOk();
        $this->withToken($token)
            ->putJson('/api/library/notebooks/'.$notebook['id'], ['is_favorite' => true])
            ->assertOk()
            ->assertJsonPath('data.is_favorite', true);

        $page = $this->withToken($token)
            ->postJson('/api/library/pages', ['notebook_id' => $notebook['id'], 'content' => 'Original'])
            ->assertCreated()
            ->json('data');
        $this->withToken($token)
            ->putJson('/api/library/pages/'.$page['id'], ['content' => 'Actualizado', 'is_pinned' => true])
            ->assertOk()
            ->assertJsonPath('data.content', 'Actualizado')
            ->assertJsonPath('data.is_pinned', true);
        $this->withToken($token)->deleteJson('/api/library/pages/'.$page['id'])->assertOk();
        $this->withToken($token)->deleteJson('/api/library/notebooks/'.$notebook['id'])->assertOk();
        $this->withToken($token)->deleteJson('/api/library/folders/'.$folderA->id)->assertOk();

        $this->assertDatabaseMissing('notebook_pages', ['id' => $page['id']]);
        $this->assertDatabaseMissing('notebook_modules', ['id' => $notebook['id']]);
        $this->assertDatabaseMissing('notebook_folders', ['id' => $folderA->id]);
    }

    public function test_unauthenticated_and_ownerless_library_records_are_not_exposed(): void
    {
        $this->getJson('/api/library/folders')->assertUnauthorized();

        $orphan = LibraryFolder::create([
            'user_id' => null,
            'name' => 'Sin propietario',
            'order_index' => 0,
        ]);
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('orphan-isolation')->plainTextToken;
        Auth::forgetGuards();

        $this->withToken($token)
            ->getJson('/api/library/folders')
            ->assertOk()
            ->assertExactJson(['ok' => true, 'data' => []]);
        $this->assertDatabaseHas('notebook_folders', ['id' => $orphan->id, 'user_id' => null]);
    }

    public function test_library_resources_are_isolated_by_the_owner_of_the_parent_folder(): void
    {
        $owner = User::factory()->create(['verified' => true]);
        $otherUser = User::factory()->create(['verified' => true]);
        $folder = LibraryFolder::create([
            'user_id' => $owner->id,
            'name' => 'Privado',
            'color' => '#2563eb',
            'icon' => 'folder',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'user_id' => $owner->id,
            'title' => 'Notas privadas',
            'color' => '#3b82f6',
            'icon' => 'book',
            'order_index' => 0,
        ]);
        $page = LibraryPage::create([
            'notebook_id' => $notebook->id,
            'title' => 'Privado',
            'content' => app(VaultCipher::class)->encrypt('No compartir'),
        ]);
        $storedContent = DB::table('notebook_pages')->where('id', $page->id)->value('content');
        $token = $otherUser->createToken('other-user')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/library/folders')
            ->assertOk()
            ->assertExactJson(['ok' => true, 'data' => []]);
        $this->withToken($token)
            ->getJson('/api/library/notebooks?folder_id='.$folder->id)
            ->assertForbidden();
        $this->withToken($token)
            ->getJson('/api/library/pages?notebook_id='.$notebook->id)
            ->assertForbidden();
        $this->withToken($token)
            ->putJson('/api/library/pages/'.$page->id, ['content' => 'Ataque'])
            ->assertForbidden();
        $this->withToken($token)
            ->deleteJson('/api/library/folders/'.$folder->id)
            ->assertForbidden();

        $this->assertDatabaseHas('notebook_pages', [
            'id' => $page->id,
            'content' => $storedContent,
        ]);
    }

    public function test_legacy_plaintext_is_encrypted_when_its_owner_reads_the_page(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $folder = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'Legado',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'user_id' => $user->id,
            'title' => 'Importado',
            'order_index' => 0,
        ]);
        $page = LibraryPage::create([
            'notebook_id' => $notebook->id,
            'title' => 'Nota antigua',
            'content' => 'Texto anterior sin cifrar',
        ]);
        $token = $user->createToken('legacy-read')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/library/pages?notebook_id='.$notebook->id)
            ->assertOk()
            ->assertJsonPath('data.0.content', 'Texto anterior sin cifrar');

        $stored = DB::table('notebook_pages')->where('id', $page->id)->value('content');
        $this->assertStringStartsWith('ENCv1:', $stored);
        $this->assertStringNotContainsString('Texto anterior sin cifrar', $stored);
    }

    public function test_library_search_returns_only_the_authenticated_users_notes(): void
    {
        $owner = User::factory()->create(['verified' => true]);
        $otherUser = User::factory()->create(['verified' => true]);
        $folder = LibraryFolder::create([
            'user_id' => $owner->id,
            'name' => 'Curso privado',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'user_id' => $owner->id,
            'title' => 'Física',
            'order_index' => 0,
        ]);
        LibraryPage::create([
            'notebook_id' => $notebook->id,
            'title' => 'Apunte de gravedad',
            'content' => app(VaultCipher::class)->encrypt('Gravedad cuántica'),
        ]);
        $ownerToken = $owner->createToken('owner-search')->plainTextToken;
        $otherToken = $otherUser->createToken('other-search')->plainTextToken;

        $this->withToken($ownerToken)
            ->getJson('/api/library/search?q=gravedad')
            ->assertOk()
            ->assertJsonPath('data.0.page_title', 'Apunte de gravedad')
            ->assertJsonPath('data.0.page_content', 'Gravedad cuántica');
        Auth::forgetGuards();
        $this->withToken($otherToken)
            ->getJson('/api/library/search?q=gravedad')
            ->assertOk()
            ->assertExactJson(['ok' => true, 'data' => []]);
    }

    public function test_search_migrates_legacy_plaintext_before_returning_owner_result(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $folder = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'Importada',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'user_id' => $user->id,
            'title' => 'Notas',
            'order_index' => 0,
        ]);
        $page = LibraryPage::create([
            'notebook_id' => $notebook->id,
            'title' => 'Apunte',
            'content' => 'Clave de estudio anterior',
        ]);
        $token = $user->createToken('legacy-search')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/library/search?q=anterior')
            ->assertOk()
            ->assertJsonPath('data.0.page_content', 'Clave de estudio anterior');

        $stored = DB::table('notebook_pages')->where('id', $page->id)->value('content');
        $this->assertStringStartsWith('ENCv1:', $stored);
        $this->assertStringNotContainsString('Clave de estudio anterior', $stored);
    }

    public function test_image_upload_stores_encrypted_private_file_and_rejects_foreign_access(): void
    {
        Storage::fake('local');
        config(['library.vault_key' => 'library-test-key-with-sufficient-length-123456']);
        $user = User::factory()->create(['verified' => true]);
        $otherUser = User::factory()->create(['verified' => true]);
        $token = $user->createToken('image-upload')->plainTextToken;
        $otherToken = $otherUser->createToken('other-image-user')->plainTextToken;
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

        $upload = $this->withToken($token)
            ->post('/api/library/upload-image', ['file' => UploadedFile::fake()->createWithContent('note.png', $png)], [
                'Accept' => 'application/json',
            ])
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('message', 'Imagen almacenada de forma privada y cifrada');
        $imageId = $upload->json('public_id');
        $path = DB::table('library_images')->where('id', $imageId)->value('path');
        Storage::disk('local')->assertExists($path);
        $this->assertStringStartsWith('ENCv1:', Storage::disk('local')->get($path));

        $this->withToken($token)
            ->getJson('/api/library/images/'.$imageId)
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png')
            ->assertContent($png);
        Auth::forgetGuards();
        $this->withToken($otherToken)
            ->getJson('/api/library/images/'.$imageId)
            ->assertNotFound();

        Auth::forgetGuards();
        $this->withToken($token)
            ->postJson('/api/library/upload-image', [
                'image' => 'data:image/svg+xml;base64,'.base64_encode('<svg></svg>'),
            ])
            ->assertBadRequest()
            ->assertJsonPath('ok', false);
        $this->withToken($token)
            ->post('/api/library/upload-image', [
                'file' => UploadedFile::fake()->createWithContent('not-an-image.png', 'plain text'),
            ], ['Accept' => 'application/json'])
            ->assertBadRequest()
            ->assertJsonPath('ok', false);
    }

    public function test_code_validation_redacts_secrets_before_calling_groq(): void
    {
        config([
            'services.groq.api_key' => 'groq-test-key',
            'services.groq.model' => 'test-model',
        ]);
        Http::fake([
            'https://api.groq.com/*' => Http::response([
                'choices' => [[
                    'message' => [
                        'content' => json_encode([
                            'isValid' => true,
                            'status' => 'valid',
                            'summary' => 'Código válido',
                            'issues' => [],
                            'fixedCode' => 'API_SECRET=[SECRET_REDACTED]',
                            'explanation' => 'Sin errores.',
                        ]),
                    ],
                ]],
            ]),
        ]);
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('code-analysis')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/library/validate-code', [
                'code' => 'API_SECRET=very-private-value-123',
                'language' => 'PHP',
            ])
            ->assertOk()
            ->assertJsonPath('data.isValid', true);

        Http::assertSent(fn ($request): bool => str_contains($request['messages'][1]['content'], '[SECRET_REDACTED]')
            && ! str_contains($request['messages'][1]['content'], 'very-private-value-123'));
    }

    public function test_invalid_ai_response_is_reported_as_a_gateway_error(): void
    {
        config(['services.groq.api_key' => 'groq-test-key']);
        Http::fake([
            'https://api.groq.com/*' => Http::response([
                'choices' => [['message' => ['content' => 'not-json']]],
            ]),
        ]);
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('invalid-analysis')->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/library/validate-code', ['code' => 'SELECT 1'])
            ->assertStatus(502)
            ->assertJsonPath('ok', false);
    }

    public function test_architecture_whiteboard_block_is_encrypted_updated_and_searchable(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('arch-whiteboard-test')->plainTextToken;

        $folder = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'Arquitectura de Software',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'title' => 'Microservicios',
            'order_index' => 0,
        ]);

        $initialDiagram = [
            'v' => 1,
            'title' => 'Arquitectura PortaLink Cloud',
            'viewport' => ['x' => 16, 'y' => -8, 'zoom' => 1.1],
            'nodes' => [
                ['id' => 'n-vpc', 'kind' => 'vpc', 'x' => 16, 'y' => 16, 'w' => 368, 'h' => 240, 'label' => 'VPC Producción', 'sublabel' => 'Subred privada', 'tone' => 'blue'],
                ['id' => 'n-gw', 'kind' => 'gateway', 'x' => 48, 'y' => 80, 'w' => 176, 'h' => 68, 'label' => 'API Gateway', 'sublabel' => 'HTTPS · Sanctum', 'tone' => 'violet'],
                ['id' => 'n-db', 'kind' => 'database', 'x' => 288, 'y' => 80, 'w' => 144, 'h' => 80, 'label' => 'Base de Datos', 'sublabel' => 'MySQL 8', 'tone' => 'blue'],
            ],
            'edges' => [
                ['id' => 'e-1', 'from' => 'n-gw', 'to' => 'n-db', 'fromPort' => 'right', 'toPort' => 'left', 'label' => 'SQL', 'style' => 'solid', 'arrow' => 'both'],
            ],
        ];

        $initialContent = "# Diseño Principal\n\n:::architecture\n".json_encode($initialDiagram, JSON_UNESCAPED_UNICODE)."\n:::";

        $page = $this->withToken($token)
            ->postJson('/api/library/pages', [
                'notebook_id' => $notebook->id,
                'title' => 'Topología Cloud',
                'content' => $initialContent,
            ])
            ->assertCreated()
            ->assertJsonPath('data.content', $initialContent)
            ->json('data');

        // Confirmar cifrado ENCv1 en reposo (sin texto plano en BD)
        $storedCiphertext = DB::table('notebook_pages')->where('id', $page['id'])->value('content');
        $this->assertStringStartsWith('ENCv1:', $storedCiphertext);
        $this->assertStringNotContainsString('Arquitectura PortaLink Cloud', $storedCiphertext);
        $this->assertStringNotContainsString(':::architecture', $storedCiphertext);

        // Actualizar pizarra agregando nodo IA + relación asíncrona
        $updatedDiagram = $initialDiagram;
        $updatedDiagram['nodes'][] = [
            'id' => 'n-ai',
            'kind' => 'ai',
            'x' => 512,
            'y' => 80,
            'w' => 176,
            'h' => 72,
            'label' => 'Motor LLM Failover',
            'sublabel' => 'Groq → Gemini',
            'tone' => 'violet',
        ];
        $updatedDiagram['edges'][] = [
            'id' => 'e-2',
            'from' => 'n-gw',
            'to' => 'n-ai',
            'fromPort' => 'right',
            'toPort' => 'left',
            'label' => 'Async',
            'style' => 'dashed',
            'arrow' => 'arrow',
        ];
        $updatedContent = "# Diseño Principal\n\n:::architecture\n".json_encode($updatedDiagram, JSON_UNESCAPED_UNICODE)."\n:::";

        $this->withToken($token)
            ->putJson('/api/library/pages/'.$page['id'], [
                'content' => $updatedContent,
            ])
            ->assertOk()
            ->assertJsonPath('data.content', $updatedContent);

        // Releer desde el backend y verificar integridad exacta del JSON del diagrama
        $fetchedContent = $this->withToken($token)
            ->getJson('/api/library/pages?notebook_id='.$notebook->id)
            ->assertOk()
            ->json('data.0.content');

        $this->assertSame($updatedContent, $fetchedContent);
        $this->assertStringContainsString('Motor LLM Failover', $fetchedContent);

        // Confirmar búsqueda cifrada por etiquetas dentro de la pizarra
        $this->withToken($token)
            ->getJson('/api/library/search?q=Motor+LLM+Failover')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.page_title', 'Topología Cloud')
            ->assertJsonPath('data.0.page_content', $updatedContent);
    }

    public function test_erd_database_diagram_block_is_encrypted_and_persisted_losslessly(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('erd-test')->plainTextToken;

        $folder = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'Bases de Datos',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'title' => 'Modelo Relacional',
            'order_index' => 0,
        ]);

        $erd = [
            'v' => 1,
            'title' => 'Esquema Facturación',
            'viewport' => ['x' => 0, 'y' => 0, 'zoom' => 1],
            'tables' => [
                [
                    'id' => 't-clientes',
                    'x' => 64,
                    'y' => 64,
                    'w' => 256,
                    'name' => 'clientes',
                    'tone' => 'blue',
                    'columns' => [
                        ['id' => 'c1', 'name' => 'id', 'type' => 'BIGINT', 'pk' => true],
                        ['id' => 'c2', 'name' => 'email', 'type' => 'VARCHAR(180)', 'unique' => true],
                    ],
                ],
                [
                    'id' => 't-facturas',
                    'x' => 400,
                    'y' => 64,
                    'w' => 256,
                    'name' => 'facturas',
                    'tone' => 'emerald',
                    'columns' => [
                        ['id' => 'c3', 'name' => 'id', 'type' => 'BIGINT', 'pk' => true],
                        ['id' => 'c4', 'name' => 'cliente_id', 'type' => 'BIGINT', 'fk' => true],
                        ['id' => 'c5', 'name' => 'total', 'type' => 'DECIMAL(12,2)'],
                    ],
                ],
            ],
            'relations' => [
                [
                    'id' => 'r1',
                    'fromTable' => 't-clientes',
                    'fromColumn' => 'id',
                    'toTable' => 't-facturas',
                    'toColumn' => 'cliente_id',
                    'cardinality' => '1:N',
                    'label' => 'emite',
                    'identifying' => true,
                ],
            ],
        ];

        $content = "# Modelo ER\n\n:::erd\n".json_encode($erd, JSON_UNESCAPED_UNICODE)."\n:::";

        $page = $this->withToken($token)
            ->postJson('/api/library/pages', [
                'notebook_id' => $notebook->id,
                'title' => 'ER Facturación',
                'content' => $content,
            ])
            ->assertCreated()
            ->assertJsonPath('data.content', $content)
            ->json('data');

        $stored = DB::table('notebook_pages')->where('id', $page['id'])->value('content');
        $this->assertStringStartsWith('ENCv1:', $stored);
        $this->assertStringNotContainsString(':::erd', $stored);

        $this->withToken($token)
            ->getJson('/api/library/search?q=Esquema+Facturaci%C3%B3n')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.page_title', 'ER Facturación')
            ->assertJsonPath('data.0.page_content', $content);
    }

    public function test_sql_lab_block_is_encrypted_and_persisted_losslessly(): void
    {
        $user = User::factory()->create(['verified' => true]);
        $token = $user->createToken('sql-lab-test')->plainTextToken;

        $folder = LibraryFolder::create([
            'user_id' => $user->id,
            'name' => 'Práctica SQL',
            'order_index' => 0,
        ]);
        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->id,
            'title' => 'Consultas JOIN',
            'order_index' => 0,
        ]);

        $sqlLab = [
            'v' => 1,
            'title' => 'Laboratorio INNER y LEFT JOIN',
            'schemaSql' => "CREATE TABLE usuarios (id INT PRIMARY KEY, nombre VARCHAR(80));\nINSERT INTO usuarios VALUES (1, 'Ana');",
            'querySql' => 'SELECT * FROM usuarios;',
        ];

        $content = "# Práctica SQL\n\n:::sql-lab\n".json_encode($sqlLab, JSON_UNESCAPED_UNICODE)."\n:::";

        $page = $this->withToken($token)
            ->postJson('/api/library/pages', [
                'notebook_id' => $notebook->id,
                'title' => 'Entrenamiento SQL',
                'content' => $content,
            ])
            ->assertCreated()
            ->assertJsonPath('data.content', $content)
            ->json('data');

        $stored = DB::table('notebook_pages')->where('id', $page['id'])->value('content');
        $this->assertStringStartsWith('ENCv1:', $stored);
        $this->assertStringNotContainsString(':::sql-lab', $stored);

        $this->withToken($token)
            ->getJson('/api/library/search?q=Laboratorio+INNER')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.page_title', 'Entrenamiento SQL')
            ->assertJsonPath('data.0.page_content', $content);
    }
}
