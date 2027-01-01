import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable, BehaviorSubject, Subject } from 'rxjs';

export interface NotebookFolder {
  id?: number;
  user_id?: number;
  name: string;
  description?: string;
  color: string;
  icon: string;
  order_index?: number;
  notebook_count?: number;
  pages_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface NotebookModule {
  id?: number;
  folder_id: number;
  user_id?: number;
  title: string;
  description?: string;
  color: string;
  icon: string;
  is_favorite?: boolean | number;
  order_index?: number;
  folder_name?: string;
  folder_color?: string;
  pages_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface NotebookPage {
  id?: number;
  notebook_id: number;
  title: string;
  slug?: string;
  content?: string;
  tags?: string;
  is_pinned?: boolean | number;
  order_index?: number;
  created_at?: string;
  updated_at?: string;
}

export interface LibraryTab {
  id: string;
  title: string;
  icon?: string;
  color?: string;
  folderId?: number | null;
  folderTitle?: string;
  notebookId?: number | null;
  notebookTitle?: string;
  pageId?: number | null;
  pageTitle?: string;
  scrollTop?: number;
  scrollPositions?: { [pageId: number]: number };
}

export interface ActiveBlockMeta {
  id: string;
  type: 'titulo' | 'subtitulo' | 'codigo' | 'alerta' | 'texto' | 'columnas' | 'imagen' | 'cuestionario' | 'arquitectura' | 'erd' | 'sql-lab';
  content: string;
}

@Injectable({
  providedIn: 'root'
})
export class LibraryService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/library`;

  // ── Shared Workspace State for Top Bar ──
  tabs$ = new BehaviorSubject<LibraryTab[]>([]);
  activeTabId$ = new BehaviorSubject<string>('');
  selectedNotebook$ = new BehaviorSubject<NotebookModule | null>(null);
  selectedFolder$ = new BehaviorSubject<NotebookFolder | null>(null);
  searchQuery$ = new BehaviorSubject<string>('');

  // ── Shared Active Block State for Top Bar Actions ──
  activeBlockMeta$ = new BehaviorSubject<ActiveBlockMeta | null>(null);
  activeBlockIndex$ = new BehaviorSubject<number>(0);
  totalBlocksCount$ = new BehaviorSubject<number>(0);
  isReadingBlock$ = new BehaviorSubject<boolean>(false);
  isRedTextActive$ = new BehaviorSubject<boolean>(false);

  // ── Actions from Top Bar to Library ──
  switchTab$ = new Subject<string>();
  closeTab$ = new Subject<{ id: string; event?: Event }>();
  openNewTab$ = new Subject<void>();
  closeOtherTabs$ = new Subject<string>();
  createNewNote$ = new Subject<void>();
  breadcrumbNav$ = new Subject<'root' | 'folder'>();
  blockAction$ = new Subject<{ action: string; payload?: any }>();

  setTabs(tabs: LibraryTab[]) {
    this.tabs$.next(tabs);
  }
  setActiveTabId(id: string) {
    this.activeTabId$.next(id);
  }
  setSelectedNotebook(nb: NotebookModule | null) {
    this.selectedNotebook$.next(nb);
  }
  setSelectedFolder(f: NotebookFolder | null) {
    this.selectedFolder$.next(f);
  }
  setSearchQuery(q: string) {
    this.searchQuery$.next(q);
  }

  setActiveBlockMeta(meta: ActiveBlockMeta | null, index: number, total: number) {
    this.activeBlockMeta$.next(meta);
    this.activeBlockIndex$.next(index);
    this.totalBlocksCount$.next(total);
  }
  setIsReadingBlock(isReading: boolean) {
    this.isReadingBlock$.next(isReading);
  }
  setIsRedTextActive(isActive: boolean) {
    this.isRedTextActive$.next(isActive);
  }
  triggerBlockAction(action: string, payload?: any) {
    this.blockAction$.next({ action, payload });
  }

  triggerSwitchTab(id: string) {
    this.switchTab$.next(id);
  }
  triggerCloseTab(id: string, event?: Event) {
    if (event) event.stopPropagation();
    this.closeTab$.next({ id, event });
  }
  triggerOpenNewTab() {
    this.openNewTab$.next();
  }
  triggerCloseOtherTabs(id: string, event?: Event) {
    if (event) event.stopPropagation();
    this.closeOtherTabs$.next(id);
  }
  triggerCreateNewNote() {
    this.createNewNote$.next();
  }
  triggerBreadcrumb(level: 'root' | 'folder') {
    this.breadcrumbNav$.next(level);
  }

  // ── Carpetas (Nivel 1) ──────────────────────────────────
  getFolders(): Observable<{ ok: boolean; data: NotebookFolder[] }> {
    return this.http.get<{ ok: boolean; data: NotebookFolder[] }>(`${this.apiUrl}/folders`);
  }

  createFolder(folder: Partial<NotebookFolder>): Observable<{ ok: boolean; message: string; data: NotebookFolder }> {
    return this.http.post<{ ok: boolean; message: string; data: NotebookFolder }>(`${this.apiUrl}/folders`, folder);
  }

  updateFolder(id: number, folder: Partial<NotebookFolder>): Observable<{ ok: boolean; message: string; data: NotebookFolder }> {
    return this.http.put<{ ok: boolean; message: string; data: NotebookFolder }>(`${this.apiUrl}/folders/${id}`, folder);
  }

  deleteFolder(id: number): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<{ ok: boolean; message: string }>(`${this.apiUrl}/folders/${id}`);
  }

  reorderFolders(orderedIds: number[]): Observable<{ ok: boolean; message: string }> {
    return this.http.put<{ ok: boolean; message: string }>(`${this.apiUrl}/folders/reorder`, { ordered_ids: orderedIds });
  }

  // ── Cuadernos (Nivel 2) ──────────────────────────────────
  getNotebooks(folderId?: number): Observable<{ ok: boolean; data: NotebookModule[] }> {
    let params = new HttpParams();
    if (folderId) {
      params = params.set('folder_id', folderId.toString());
    }
    return this.http.get<{ ok: boolean; data: NotebookModule[] }>(`${this.apiUrl}/notebooks`, { params });
  }

  createNotebook(notebook: Partial<NotebookModule>): Observable<{ ok: boolean; message: string; data: NotebookModule }> {
    return this.http.post<{ ok: boolean; message: string; data: NotebookModule }>(`${this.apiUrl}/notebooks`, notebook);
  }

  updateNotebook(id: number, notebook: Partial<NotebookModule>): Observable<{ ok: boolean; message: string; data: NotebookModule }> {
    return this.http.put<{ ok: boolean; message: string; data: NotebookModule }>(`${this.apiUrl}/notebooks/${id}`, notebook);
  }

  deleteNotebook(id: number): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<{ ok: boolean; message: string }>(`${this.apiUrl}/notebooks/${id}`);
  }

  reorderNotebooks(orderedIds: number[]): Observable<{ ok: boolean; message: string }> {
    return this.http.put<{ ok: boolean; message: string }>(`${this.apiUrl}/notebooks/reorder`, { ordered_ids: orderedIds });
  }

  // ── Apuntes / Páginas (Nivel 3) ──────────────────────────
  getPages(notebookId: number): Observable<{ ok: boolean; data: NotebookPage[] }> {
    const params = new HttpParams().set('notebook_id', notebookId.toString());
    return this.http.get<{ ok: boolean; data: NotebookPage[] }>(`${this.apiUrl}/pages`, { params });
  }

  createPage(page: Partial<NotebookPage>): Observable<{ ok: boolean; message: string; data: NotebookPage }> {
    return this.http.post<{ ok: boolean; message: string; data: NotebookPage }>(`${this.apiUrl}/pages`, page);
  }

  updatePage(id: number, page: Partial<NotebookPage>): Observable<{ ok: boolean; message: string; data: NotebookPage }> {
    return this.http.put<{ ok: boolean; message: string; data: NotebookPage }>(`${this.apiUrl}/pages/${id}`, page);
  }

  deletePage(id: number): Observable<{ ok: boolean; message: string }> {
    return this.http.delete<{ ok: boolean; message: string }>(`${this.apiUrl}/pages/${id}`);
  }

  // ── Buscador Global ──────────────────────────────────────
  search(query: string): Observable<{ ok: boolean; data: any[] }> {
    const params = new HttpParams().set('q', query);
    return this.http.get<{ ok: boolean; data: any[] }>(`${this.apiUrl}/search`, { params });
  }

  // ── Subida de Imágenes a Cloudinary ──────────────────────
  uploadImage(file: File): Observable<{ ok: boolean; url: string; secure_url?: string; public_id?: string; message?: string }> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post<{ ok: boolean; url: string; secure_url?: string; public_id?: string; message?: string }>(
      `${this.apiUrl}/upload-image`,
      formData
    );
  }

  uploadImageBase64(base64Data: string, fileName?: string): Observable<{ ok: boolean; url: string; secure_url?: string; public_id?: string; message?: string }> {
    return this.http.post<{ ok: boolean; url: string; secure_url?: string; public_id?: string; message?: string }>(
      `${this.apiUrl}/upload-image`,
      { image: base64Data, name: fileName }
    );
  }

  // ── Validación e Inspección de Código con IA ────────────────
  validateCode(code: string, language: string): Observable<{
    ok: boolean;
    data: {
      isValid: boolean;
      status: 'valid' | 'warning' | 'error';
      summary: string;
      issues: Array<{ line: number; message: string; severity: string }>;
      fixedCode: string;
      explanation: string;
    };
    message?: string;
  }> {
    return this.http.post<any>(`${this.apiUrl}/validate-code`, { code, language });
  }
}
