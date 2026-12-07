<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LibraryFolder;
use App\Models\LibraryImage;
use App\Models\LibraryNotebook;
use App\Models\LibraryPage;
use App\Services\Library\CodeAnalysisFailed;
use App\Services\Library\CodeAnalyzer;
use App\Services\Library\VaultCipher;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class LibraryController extends Controller
{
    public function folders(Request $request): JsonResponse
    {
        $folders = LibraryFolder::query()
            ->where('user_id', $request->user()->getKey())
            ->withCount(['notebooks as notebook_count', 'pages as pages_count'])
            ->orderBy('order_index')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (LibraryFolder $folder): array => $this->folderPayload($folder));

        return response()->json(['ok' => true, 'data' => $folders]);
    }

    public function createFolder(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'color' => ['nullable', 'string', 'max:50'],
            'icon' => ['nullable', 'string', 'max:50'],
        ]);
        $userId = (int) $request->user()->getKey();

        $folder = LibraryFolder::create([
            'user_id' => $userId,
            'name' => trim($data['name']),
            'description' => $data['description'] ?? '',
            'color' => $data['color'] ?? '#2563eb',
            'icon' => $data['icon'] ?? 'folder',
            'order_index' => (int) (LibraryFolder::where('user_id', $userId)->max('order_index') ?? -1) + 1,
        ]);

        return response()->json([
            'ok' => true,
            'message' => 'Carpeta creada exitosamente',
            'data' => $this->folderPayload($folder),
        ], 201);
    }

    public function reorderFolders(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ordered_ids' => ['required', 'array', 'max:1000'],
            'ordered_ids.*' => ['required', 'integer', 'distinct', 'min:1'],
        ]);
        $userId = (int) $request->user()->getKey();
        $ids = $data['ordered_ids'];
        $ownedCount = LibraryFolder::where('user_id', $userId)->whereIn('id', $ids)->count();

        abort_unless($ownedCount === count($ids), 403, 'No tienes permiso para reordenar una o más carpetas.');

        DB::transaction(function () use ($ids, $userId): void {
            foreach ($ids as $index => $id) {
                LibraryFolder::where('user_id', $userId)->whereKey($id)->update(['order_index' => $index]);
            }
        });

        return response()->json([
            'ok' => true,
            'message' => 'Orden de carpetas actualizado exitosamente',
        ]);
    }

    public function updateFolder(Request $request, int $id): JsonResponse
    {
        $folder = $this->ownedFolder($id, (int) $request->user()->getKey());
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'color' => ['sometimes', 'nullable', 'string', 'max:50'],
            'icon' => ['sometimes', 'nullable', 'string', 'max:50'],
            'order_index' => ['sometimes', 'integer', 'min:0'],
        ]);
        $folder->fill($data)->save();

        return response()->json([
            'ok' => true,
            'message' => 'Carpeta actualizada exitosamente',
            'data' => $this->folderPayload($folder->refresh()),
        ]);
    }

    public function deleteFolder(Request $request, int $id): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $folder = $this->ownedFolder($id, $userId);

        DB::transaction(function () use ($folder): void {
            $notebookIds = $folder->notebooks()->pluck('id');
            LibraryPage::whereIn('notebook_id', $notebookIds)->delete();
            $folder->notebooks()->delete();
            $folder->delete();
        });

        return response()->json(['ok' => true, 'message' => 'Carpeta eliminada correctamente']);
    }

    public function notebooks(Request $request): JsonResponse
    {
        $userId = (int) $request->user()->getKey();
        $query = $this->ownedNotebooks($userId)
            ->with('folder')
            ->withCount('pages');

        if ($request->filled('folder_id')) {
            $folder = $this->ownedFolder((int) $request->query('folder_id'), $userId);
            $query->where('folder_id', $folder->getKey());
        }

        $notebooks = $query
            ->orderBy('order_index')
            ->orderByDesc('is_favorite')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (LibraryNotebook $notebook): array => $this->notebookPayload($notebook));

        return response()->json(['ok' => true, 'data' => $notebooks]);
    }

    public function createNotebook(Request $request): JsonResponse
    {
        $data = $request->validate([
            'folder_id' => ['required', 'integer', 'min:1'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:10000'],
            'color' => ['nullable', 'string', 'max:50'],
            'icon' => ['nullable', 'string', 'max:50'],
        ]);
        $userId = (int) $request->user()->getKey();
        $folder = $this->ownedFolder((int) $data['folder_id'], $userId);

        $notebook = LibraryNotebook::create([
            'folder_id' => $folder->getKey(),
            'user_id' => $userId,
            'title' => trim($data['title']),
            'description' => $data['description'] ?? '',
            'color' => $data['color'] ?? '#3b82f6',
            'icon' => $data['icon'] ?? 'book',
            'order_index' => (int) ($folder->notebooks()->max('order_index') ?? -1) + 1,
        ])->load('folder')->loadCount('pages');

        return response()->json([
            'ok' => true,
            'message' => 'Cuaderno creado exitosamente',
            'data' => $this->notebookPayload($notebook),
        ], 201);
    }

    public function reorderNotebooks(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ordered_ids' => ['required', 'array', 'max:1000'],
            'ordered_ids.*' => ['required', 'integer', 'distinct', 'min:1'],
        ]);
        $userId = (int) $request->user()->getKey();
        $ids = $data['ordered_ids'];
        $ownedCount = $this->ownedNotebooks($userId)->whereIn('notebook_modules.id', $ids)->count();

        abort_unless($ownedCount === count($ids), 403, 'No tienes permiso para reordenar uno o más cuadernos.');

        DB::transaction(function () use ($ids, $userId): void {
            foreach ($ids as $index => $id) {
                $this->ownedNotebooks($userId)->whereKey($id)->update(['order_index' => $index]);
            }
        });

        return response()->json([
            'ok' => true,
            'message' => 'Orden de cuadernos actualizado exitosamente',
        ]);
    }

    public function updateNotebook(Request $request, int $id): JsonResponse
    {
        $notebook = $this->ownedNotebook($id, (int) $request->user()->getKey());
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'color' => ['sometimes', 'nullable', 'string', 'max:50'],
            'icon' => ['sometimes', 'nullable', 'string', 'max:50'],
            'is_favorite' => ['sometimes', 'boolean'],
            'order_index' => ['sometimes', 'integer', 'min:0'],
        ]);

        $notebook->fill($data)->save();
        $notebook->refresh()->load('folder')->loadCount('pages');

        return response()->json([
            'ok' => true,
            'message' => 'Cuaderno actualizado exitosamente',
            'data' => $this->notebookPayload($notebook),
        ]);
    }

    public function deleteNotebook(Request $request, int $id): JsonResponse
    {
        $notebook = $this->ownedNotebook($id, (int) $request->user()->getKey());

        DB::transaction(function () use ($notebook): void {
            $notebook->pages()->delete();
            $notebook->delete();
        });

        return response()->json(['ok' => true, 'message' => 'Cuaderno eliminado correctamente']);
    }

    public function pages(Request $request, VaultCipher $cipher): JsonResponse
    {
        $data = $request->validate([
            'notebook_id' => ['required', 'integer', 'min:1'],
        ]);
        $notebook = $this->ownedNotebook((int) $data['notebook_id'], (int) $request->user()->getKey());
        $pages = $notebook->pages()
            ->orderByDesc('is_pinned')
            ->orderBy('order_index')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (LibraryPage $page): array => $this->pagePayload($page, $this->readContent($page, $cipher)));

        return response()->json(['ok' => true, 'data' => $pages]);
    }

    public function createPage(Request $request, VaultCipher $cipher): JsonResponse
    {
        $data = $request->validate([
            'notebook_id' => ['required', 'integer', 'min:1'],
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'content' => ['nullable', 'string', 'max:2000000'],
            'tags' => ['nullable', 'string', 'max:255'],
        ]);
        $notebook = $this->ownedNotebook((int) $data['notebook_id'], (int) $request->user()->getKey());
        $content = (string) ($data['content'] ?? '');
        $page = $notebook->pages()->create([
            'title' => trim($data['title'] ?? 'Nuevo Apunte'),
            'content' => $cipher->encrypt($content),
            'tags' => trim((string) ($data['tags'] ?? '')),
        ]);

        return response()->json([
            'ok' => true,
            'message' => 'Apunte creado y cifrado exitosamente',
            'data' => $this->pagePayload($page, $content),
        ], 201);
    }

    public function updatePage(Request $request, int $id, VaultCipher $cipher): JsonResponse
    {
        $page = $this->ownedPage($id, (int) $request->user()->getKey());
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'content' => ['sometimes', 'nullable', 'string', 'max:2000000'],
            'tags' => ['sometimes', 'nullable', 'string', 'max:255'],
            'is_pinned' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('content', $data)) {
            $data['content'] = $cipher->encrypt((string) ($data['content'] ?? ''));
        }
        $page->fill($data)->save();
        $page->refresh();
        $content = array_key_exists('content', $data)
            ? $cipher->decrypt($page->getRawOriginal('content'))
            : $this->readContent($page, $cipher);

        return response()->json([
            'ok' => true,
            'message' => $data === [] ? 'Sin cambios' : 'Apunte guardado y cifrado correctamente',
            'data' => $this->pagePayload($page, $content),
        ]);
    }

    public function deletePage(Request $request, int $id): JsonResponse
    {
        $page = $this->ownedPage($id, (int) $request->user()->getKey());
        $page->delete();

        return response()->json(['ok' => true, 'message' => 'Apunte eliminado correctamente']);
    }

    public function search(Request $request, VaultCipher $cipher): JsonResponse
    {
        $data = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
        ]);
        $query = trim((string) ($data['q'] ?? ''));
        if ($query === '') {
            return response()->json(['ok' => true, 'data' => []]);
        }

        $queryBuilder = LibraryPage::query()
            ->select([
                'notebook_pages.id',
                'notebook_pages.id as page_id',
                'notebook_pages.notebook_id',
                'notebook_pages.title as page_title',
                'notebook_pages.content as page_content',
                'notebook_pages.tags',
                'notebook_pages.updated_at',
                'notebook_modules.title as notebook_title',
                'notebook_modules.color as notebook_color',
                'notebook_folders.id as folder_id',
                'notebook_folders.name as folder_name',
            ])
            ->join('notebook_modules', 'notebook_modules.id', '=', 'notebook_pages.notebook_id')
            ->join('notebook_folders', 'notebook_folders.id', '=', 'notebook_modules.folder_id')
            ->where('notebook_folders.user_id', $request->user()->getKey())
            ->orderBy('notebook_pages.id');

        $needle = mb_strtolower($query);
        $words = array_values(array_filter(
            preg_split('/\s+/', $needle) ?: [],
            static fn (string $word): bool => mb_strlen($word) >= 2
        ));
        $matches = [];

        $lastId = 0;
        do {
            $batch = (clone $queryBuilder)
                ->where('notebook_pages.id', '>', $lastId)
                ->limit(100)
                ->get();

            foreach ($batch as $page) {
                $content = $this->readContent($page, $cipher, 'page_content');
                $title = mb_strtolower((string) $page->page_title);
                $text = mb_strtolower($content);
                $tags = mb_strtolower((string) $page->tags);
                $notebookTitle = mb_strtolower((string) $page->notebook_title);
                $folderName = mb_strtolower((string) $page->folder_name);
                $fullMatch = str_contains($title, $needle)
                    || str_contains($text, $needle)
                    || str_contains($tags, $needle)
                    || str_contains($notebookTitle, $needle)
                    || str_contains($folderName, $needle);

                $wordsMatch = count($words) > 1
                    && count($words) <= 5
                    && collect($words)->every(
                        static fn (string $word): bool => str_contains($title, $word)
                            || str_contains($text, $word)
                            || str_contains($tags, $word)
                    );

                if ($fullMatch || $wordsMatch) {
                    $matches[] = [
                        'page_id' => (int) $page->page_id,
                        'page_title' => $page->page_title,
                        'page_content' => $content,
                        'tags' => $page->tags,
                        'updated_at' => $page->updated_at,
                        'notebook_id' => (int) $page->notebook_id,
                        'notebook_title' => $page->notebook_title,
                        'notebook_color' => $page->notebook_color,
                        'folder_id' => (int) $page->folder_id,
                        'folder_name' => $page->folder_name,
                        '_score' => (str_contains($title, $needle) ? 20 : 0)
                            + (str_contains($text, $needle) ? 10 : 0)
                            + ($wordsMatch ? 5 : 0),
                    ];
                }
            }

            if ($batch->isNotEmpty()) {
                $lastId = (int) $batch->last()->id;
            }

            if (count($matches) > 80) {
                usort($matches, static fn (array $a, array $b): int => $b['_score'] <=> $a['_score']);
                $matches = array_slice($matches, 0, 40);
            }
        } while ($batch->isNotEmpty());

        usort($matches, static fn (array $a, array $b): int => $b['_score'] <=> $a['_score']);
        $matches = array_slice($matches, 0, 40);
        foreach ($matches as &$match) {
            unset($match['_score']);
        }

        return response()->json(['ok' => true, 'data' => $matches]);
    }

    public function uploadImage(Request $request, VaultCipher $cipher): JsonResponse
    {
        $file = $request->file('file') ?? $request->file('image');
        if ($file instanceof UploadedFile) {
            $request->validate(['file' => ['nullable', 'file', 'max:20480'], 'image' => ['nullable', 'file', 'max:20480']]);
            if (! $file->isValid()) {
                return response()->json(['ok' => false, 'message' => 'No se pudo leer el archivo subido.'], 400);
            }

            $contents = file_get_contents($file->getRealPath());
        } else {
            $data = $request->validate([
                'image' => ['required_without:file', 'string', 'max:28000000'],
                'name' => ['nullable', 'string', 'max:255'],
            ]);
            $image = $data['image'];
            if (! preg_match('/^data:image\/(?:jpeg|png|webp|gif|bmp|avif);base64,([A-Za-z0-9+\/=\r\n]+)$/i', $image, $match)) {
                return response()->json(['ok' => false, 'message' => 'La imagen debe ser una imagen raster válida.'], 400);
            }

            $contents = base64_decode($match[1], true);
        }

        if (! is_string($contents) || $contents === '' || strlen($contents) > 20 * 1024 * 1024) {
            return response()->json(['ok' => false, 'message' => 'El archivo supera el tamaño máximo permitido de 20 MB.'], 400);
        }

        $imageInfo = @getimagesizefromstring($contents);
        $mimeType = is_array($imageInfo) ? ($imageInfo['mime'] ?? '') : '';
        $allowedMimes = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
            'image/bmp' => 'bmp',
            'image/avif' => 'avif',
        ];
        if (! isset($allowedMimes[$mimeType])) {
            return response()->json([
                'ok' => false,
                'message' => 'Formato no permitido por seguridad. Solo se aceptan imágenes raster (JPG, PNG, WEBP, GIF, BMP, AVIF).',
            ], 400);
        }
        if ($imageInfo[0] <= 0 || $imageInfo[1] <= 0 || $imageInfo[0] * $imageInfo[1] > 40000000) {
            return response()->json([
                'ok' => false,
                'message' => 'Las dimensiones de la imagen no son válidas o superan el límite permitido.',
            ], 400);
        }

        $id = (string) Str::uuid();
        $path = 'library/'.(int) $request->user()->getKey().'/'.$id.'.enc';
        $size = strlen($contents);
        $encrypted = $cipher->encrypt($contents);
        if (! Storage::disk('local')->put($path, $encrypted)) {
            throw new RuntimeException('No se pudo guardar la imagen en el almacenamiento privado.');
        }

        try {
            LibraryImage::create([
                'id' => $id,
                'user_id' => $request->user()->getKey(),
                'path' => $path,
                'mime_type' => $mimeType,
                'width' => (int) $imageInfo[0],
                'height' => (int) $imageInfo[1],
                'size' => $size,
                'created_at' => now(),
            ]);
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }

        $url = route('library.images.show', ['image' => $id]);

        return response()->json([
            'ok' => true,
            'message' => 'Imagen almacenada de forma privada y cifrada',
            'url' => $url,
            'secure_url' => $url,
            'public_id' => $id,
            'width' => (int) $imageInfo[0],
            'height' => (int) $imageInfo[1],
            'format' => $allowedMimes[$mimeType],
            'bytes' => $size,
        ]);
    }

    public function showImage(Request $request, string $image, VaultCipher $cipher): Response
    {
        $asset = LibraryImage::query()
            ->whereKey($image)
            ->where('user_id', $request->user()->getKey())
            ->firstOrFail();
        $disk = Storage::disk('local');
        abort_unless($disk->exists($asset->path), 404);
        $stored = $disk->get($asset->path);
        abort_unless(is_string($stored), 404);
        $contents = $cipher->decrypt($stored);

        return response($contents, 200, [
            'Content-Type' => $asset->mime_type,
            'Content-Length' => (string) strlen($contents),
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function validateCode(Request $request, CodeAnalyzer $analyzer): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:50000'],
            'language' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $result = $analyzer->analyze(trim($data['code']), strtolower(trim($data['language'] ?? 'código')));
        } catch (CodeAnalysisFailed $exception) {
            Log::warning('Library code analysis failed.', ['exception' => $exception::class]);

            return response()->json(['ok' => false, 'message' => 'Error al validar el código.'], 502);
        }

        return response()->json(['ok' => true, 'data' => $result]);
    }

    private function ownedFolder(int $id, int $userId): LibraryFolder
    {
        $folder = LibraryFolder::whereKey($id)->where('user_id', $userId)->first();
        abort_unless($folder !== null, 403, 'No tienes permiso para acceder a esta carpeta.');

        return $folder;
    }

    private function ownedNotebooks(int $userId): Builder
    {
        return LibraryNotebook::query()->whereHas('folder', fn (Builder $query) => $query->where('user_id', $userId));
    }

    private function ownedNotebook(int $id, int $userId): LibraryNotebook
    {
        $notebook = $this->ownedNotebooks($userId)->whereKey($id)->first();
        abort_unless($notebook !== null, 403, 'No tienes permiso para acceder a este cuaderno.');

        return $notebook;
    }

    private function ownedPage(int $id, int $userId): LibraryPage
    {
        $page = LibraryPage::query()
            ->whereKey($id)
            ->whereHas('notebook.folder', fn (Builder $query) => $query->where('user_id', $userId))
            ->first();
        abort_unless($page !== null, 403, 'No tienes permiso para acceder a este apunte.');

        return $page;
    }

    private function folderPayload(LibraryFolder $folder): array
    {
        return [
            'id' => (int) $folder->id,
            'user_id' => (int) $folder->user_id,
            'name' => $folder->name,
            'description' => $folder->description,
            'color' => $folder->color,
            'icon' => $folder->icon,
            'order_index' => (int) $folder->order_index,
            'created_at' => $folder->created_at,
            'updated_at' => $folder->updated_at,
            'notebook_count' => (int) ($folder->notebook_count ?? 0),
            'pages_count' => (int) ($folder->pages_count ?? 0),
        ];
    }

    private function notebookPayload(LibraryNotebook $notebook): array
    {
        return [
            'id' => (int) $notebook->id,
            'folder_id' => (int) $notebook->folder_id,
            'user_id' => (int) $notebook->user_id,
            'title' => $notebook->title,
            'description' => $notebook->description,
            'color' => $notebook->color,
            'icon' => $notebook->icon,
            'is_favorite' => (bool) $notebook->is_favorite,
            'order_index' => (int) $notebook->order_index,
            'created_at' => $notebook->created_at,
            'updated_at' => $notebook->updated_at,
            'folder_name' => $notebook->folder?->name,
            'folder_color' => $notebook->folder?->color,
            'pages_count' => (int) ($notebook->pages_count ?? 0),
        ];
    }

    private function pagePayload(LibraryPage $page, string $content): array
    {
        return [
            'id' => (int) $page->id,
            'notebook_id' => (int) $page->notebook_id,
            'title' => $page->title,
            'slug' => $page->slug,
            'content' => $content,
            'tags' => $page->tags,
            'is_pinned' => (bool) $page->is_pinned,
            'order_index' => (int) $page->order_index,
            'created_at' => $page->created_at,
            'updated_at' => $page->updated_at,
        ];
    }

    private function readContent(LibraryPage $page, VaultCipher $cipher, string $column = 'content'): string
    {
        $stored = (string) ($column === 'content' ? $page->getRawOriginal('content') : $page->getAttribute($column));
        if ($stored !== '' && ! $cipher->isEncrypted($stored)) {
            $encrypted = $cipher->encrypt($stored);
            $pageId = $column === 'content' ? $page->getKey() : $page->getAttribute('page_id');
            LibraryPage::whereKey($pageId)->where('content', $stored)->update(['content' => $encrypted]);

            return $stored;
        }

        return $cipher->decrypt($stored);
    }
}
