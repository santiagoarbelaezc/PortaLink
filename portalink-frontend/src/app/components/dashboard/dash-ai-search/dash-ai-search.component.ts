import { Component, Input, Output, EventEmitter, inject, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { RotbotMode } from '../../../services/robot-chat.service';
import { LibraryService } from '../../../services/library.service';
import { AuthService } from '../../../services/auth.service';
import { SessionTimerService } from '../../../services/session-timer.service';

export type { RotbotMode };

const TAB_LABELS: Record<string, string> = {
  dashboard: 'Inicio',
  rotbot: 'Rotbot English Coach',
  finances: 'Finanzas',
  itinerary: 'Calendario',
  library: 'Biblioteca',
  analytics: 'Finanzas',
  stats: 'Finanzas',
  messages: 'Mensajes',
  users: 'Usuarios',
  reports: 'Finanzas',
  config: 'Configuración',
  'db-viewer': 'Visor de Base de Datos',
};

@Component({
  selector: 'app-dash-ai-search',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <header class="flex-shrink-0 flex items-center justify-between px-3.5 sm:px-6 border-b relative z-30 transition-all duration-300 gap-2 sm:gap-4"
            [style.padding-top]="isMobileScreen ? 'calc(env(safe-area-inset-top, 0px) + 0.45rem)' : null"
            [ngClass]="[
              theme === 'dark' ? 'bg-[#0a0a0a]/90 backdrop-blur-xl border-white/[0.08]' : 'bg-white/90 backdrop-blur-xl border-neutral-200/80',
              activeTab === 'library' && isNotesView ? 'py-2.5 min-h-[62px] sm:min-h-[64px]' : 'py-2.5 sm:py-3 min-h-[60px] sm:min-h-[64px]'
            ]">

      <!-- ═══════════════════════ LEFT: IDENTITY / BREADCRUMB / LIBRARY TABS ═══════════════════════ -->
      <div class="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        
        <!-- Sidebar Toggle (Hamburguesa) -->
        <button (click)="toggleSidebar.emit()"
                class="w-9 h-9 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-center shrink-0 active:scale-95"
                [ngClass]="theme === 'dark'
                  ? 'bg-white/[0.03] border-white/[0.08] text-neutral-300 hover:text-white hover:bg-white/[0.07] hover:border-white/[0.16]'
                  : 'bg-neutral-50/80 border-neutral-200/90 text-neutral-700 hover:text-black hover:bg-neutral-100 hover:border-neutral-300'"
                title="Alternar menú lateral">
          <svg class="w-4 h-4 sm:w-[18px] sm:h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <!-- A. Standard Breadcrumb (Non-Rotbot Tabs & Non-Notes-View) -->
        <ng-container *ngIf="activeTab !== 'rotbot' && !(activeTab === 'library' && isNotesView)">
          <div class="h-4 w-px hidden sm:block shrink-0" [ngClass]="theme === 'dark' ? 'bg-white/[0.1]' : 'bg-neutral-200'"></div>
          <nav class="flex items-center gap-2 min-w-0" aria-label="Ubicación actual">
            <span class="text-[11px] font-headline font-medium uppercase tracking-[0.14em] hidden sm:inline-block"
                  [ngClass]="theme === 'dark' ? 'text-neutral-500' : 'text-neutral-400'">Consola</span>
            <span class="text-xs opacity-35 hidden sm:inline-block select-none"
                  [ngClass]="theme === 'dark' ? 'text-neutral-500' : 'text-neutral-400'">/</span>
            <span class="text-[13px] sm:text-sm font-headline font-bold tracking-tight truncate"
                  [ngClass]="theme === 'dark' ? 'text-white' : 'text-neutral-950'">{{ currentLabel }}</span>
          </nav>
        </ng-container>

        <!-- B. Rotbot English Coach Identity in Top Header -->
        <ng-container *ngIf="activeTab === 'rotbot'">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
                 [ngClass]="theme === 'dark' ? 'bg-[#141419] border border-neutral-800 text-white' : 'bg-neutral-100 border border-neutral-200 text-neutral-900'">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
              </svg>
            </div>
            <div class="min-w-0">
              <h1 class="text-sm sm:text-base font-headline font-bold tracking-tight truncate leading-none"
                  [ngClass]="theme === 'dark' ? 'text-white' : 'text-neutral-900'">
                Rotbot IA
              </h1>
              <p class="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-400 truncate mt-1 leading-none hidden sm:block">
                Coach de Idiomas & Tutor Inteligente
              </p>
            </div>
          </div>
        </ng-container>

        <!-- C. LIBRARY NOTES VIEW: BREADCRUMBS MINIMALISTAS -->
        <ng-container *ngIf="activeTab === 'library' && isNotesView">
          <div class="h-4 w-px hidden sm:block shrink-0" [ngClass]="theme === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'"></div>

          <!-- Migas de pan compactas (Desktop/Tablet) -->
          <div class="hidden sm:flex items-center gap-2 text-xs font-headline shrink-0 select-none"
               [ngClass]="theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'">
            <button (click)="libraryService.triggerBreadcrumb('root')" 
                    class="transition-colors inline-flex items-center gap-1.5 cursor-pointer font-medium"
                    [ngClass]="theme === 'dark' ? 'hover:text-white' : 'hover:text-neutral-950'">
              <svg class="w-3.5 h-3.5 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"/></svg>
              <span>Biblioteca</span>
            </button>
            <span class="opacity-30">/</span>
            <button *ngIf="selectedFolder$ | async as folder" 
                    (click)="libraryService.triggerBreadcrumb('folder')"
                    class="transition-colors truncate max-w-[140px] cursor-pointer font-medium"
                    [ngClass]="theme === 'dark' ? 'hover:text-white' : 'hover:text-neutral-950'">
              {{ folder.name }}
            </button>
            <span *ngIf="selectedFolder$ | async" class="opacity-30">/</span>
            <span *ngIf="(selectedNotebook$ | async) as notebook"
                  class="font-semibold truncate max-w-[200px] inline-flex items-center px-2.5 py-1 rounded-lg border text-[11.5px]"
                  [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.08] text-white' : 'bg-neutral-50 border-neutral-200/90 text-neutral-950'">
              <span class="truncate">{{ notebook.title }}</span>
            </span>
          </div>

          <!-- TÍTULO MÓVIL ELEGANTE (sm:hidden) CON BOTÓN VOLVER -->
          <div class="flex sm:hidden items-center gap-1.5 min-w-0 flex-1">
            <button type="button"
                    (click)="libraryService.triggerBreadcrumb('folder')"
                    title="Volver a los cuadernos"
                    class="w-7 h-7 -ml-1 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 active:scale-90"
                    [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-300 active:bg-white/[0.08]' : 'border-neutral-200 bg-neutral-100 text-neutral-700 active:bg-neutral-200'">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>
            <ng-container *ngIf="(selectedNotebook$ | async) as notebook; else defaultNotesMobileTitle">
              <span class="font-headline font-bold text-xs tracking-tight truncate max-w-[140px]"
                    [ngClass]="theme === 'dark' ? 'text-white' : 'text-neutral-900'">
                {{ notebook.title }}
              </span>
            </ng-container>
            <ng-template #defaultNotesMobileTitle>
              <span class="font-headline font-bold text-xs tracking-tight truncate"
                    [ngClass]="theme === 'dark' ? 'text-white' : 'text-neutral-900'">
                Apuntes
              </span>
            </ng-template>
          </div>

        </ng-container>

      </div>

      <!-- ═══════════════════════ RIGHT: ACTIONS & CONTROLS ═══════════════════════ -->
      <div class="flex items-center gap-2 sm:gap-2.5 shrink-0">
        
        <!-- A. Non-Rotbot & Non-Notes Action: Ver Sitio en Vivo -->
        <ng-container *ngIf="activeTab !== 'rotbot' && !(activeTab === 'library' && isNotesView)">
          <a routerLink="/"
             class="group/site h-9 inline-flex items-center gap-1.5 px-3 sm:px-3.5 rounded-xl text-xs font-headline font-semibold tracking-tight border transition-all duration-200 active:scale-[0.98]"
             [ngClass]="theme === 'dark'
               ? 'bg-white/[0.06] border-white/[0.12] text-white hover:bg-white/[0.12] hover:border-white/[0.22]'
               : 'bg-neutral-950 border-neutral-950 text-white hover:bg-neutral-800 force-white'"
             title="Abrir sitio web público">
            <span class="hidden sm:inline">Ver sitio</span>
            <svg class="w-3.5 h-3.5 opacity-85 transition-transform duration-200 group-hover/site:translate-x-0.5 group-hover/site:-translate-y-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
          </a>
        </ng-container>

        <!-- B. Rotbot Action: Voice Toggle -->
        <ng-container *ngIf="activeTab === 'rotbot'">
          <!-- Mute / Voice Active Toggle -->
          <button (click)="rotbotMutedChange.emit(!rotbotMuted)"
                  class="px-3 py-2 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-1.5 text-xs sm:text-sm font-semibold"
                  [ngClass]="rotbotMuted 
                    ? 'bg-red-500/10 border-red-500/30 text-red-500' 
                    : (theme === 'dark' ? 'bg-[#141419] border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-700' : 'bg-neutral-100 border-neutral-200 text-neutral-700 hover:text-black')"
                  [title]="rotbotMuted ? 'Desactivar silencio' : 'Silenciar voz'">
            <svg *ngIf="!rotbotMuted" class="w-4 h-4 text-white shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.414 0-.75-.336-.75-.75V8.25c0-.414.336-.75.75-.75h2.24z" />
            </svg>
            <svg *ngIf="rotbotMuted" class="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.414 0-.75-.336-.75-.75V8.25c0-.414.336-.75.75-.75h2.24z" />
            </svg>
            <span class="hidden sm:inline">{{ rotbotMuted ? 'Mudo' : 'Voz activa' }}</span>
          </button>
        </ng-container>

        <!-- C. LIBRARY NOTES VIEW: TOOLBAR MINIMALISTA DEL BLOQUE (SOLO DESKTOP/TABLET) -->
        <ng-container *ngIf="activeTab === 'library' && isNotesView && (activeBlockMeta$ | async) as currentBlock">
          <div class="hidden md:flex relative items-center gap-1.5 px-2 py-1.5 rounded-full border text-xs font-headline font-semibold transition-all max-w-[calc(100vw-130px)] sm:max-w-none overflow-x-auto sm:overflow-visible scrollbar-none select-none shrink-0"
               [ngClass]="theme === 'dark' 
                 ? 'bg-[#121215] border-[#222226] text-neutral-200' 
                 : 'bg-neutral-50 border-neutral-200/90 text-neutral-800 shadow-2xs'">
            
            <!-- ════ CLUSTER 1: SELECTOR DE TIPO DE BLOQUE ════ -->
            <div class="relative">
              <button type="button"
                      (click)="toggleTypeDropdown($event)"
                      title="Cambiar formato del bloque (Atajos: T, S, N, C, A, 2, I)"
                      class="h-8 px-3 rounded-full flex items-center gap-2 text-xs font-headline font-bold transition-all cursor-pointer active:scale-95"
                      [ngClass]="isTypeDropdownOpen 
                        ? (theme === 'dark' ? 'bg-neutral-800 text-white' : 'bg-white text-black shadow-2xs')
                        : (theme === 'dark' ? 'hover:bg-neutral-800/80 text-neutral-200 hover:text-white' : 'hover:bg-white text-neutral-800 hover:text-black')">
                
                <!-- Ícono dinámico según el tipo actual -->
                <div class="w-4 h-4 flex items-center justify-center shrink-0"
                     [ngClass]="getBlockTypeIconColorClass(currentBlock.type)">
                  <!-- Columnas -->
                  <svg *ngIf="currentBlock.type === 'columnas'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <rect x="3.5" y="4.5" width="7" height="15" rx="1.5" />
                    <rect x="13.5" y="4.5" width="7" height="15" rx="1.5" />
                  </svg>
                  <!-- Título H1 -->
                  <svg *ngIf="currentBlock.type === 'titulo'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.3">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 5.5v13M12.75 5.5v13M3.75 12h9M18.75 18.5V9.75l-2.25 1.5" />
                  </svg>
                  <!-- Subtítulo H2 -->
                  <svg *ngIf="currentBlock.type === 'subtitulo'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.3">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 5.5v13M12 5.5v13M3.75 12h8.25M17.25 10a2 2 0 114 0c0 1.5-2.25 2.5-4 4.5h4" />
                  </svg>
                  <!-- Texto -->
                  <svg *ngIf="currentBlock.type === 'texto'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h11" />
                  </svg>
                  <!-- Código -->
                  <svg *ngIf="currentBlock.type === 'codigo'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M8 8.5L4 12l4 3.5m8-7l4 3.5-4 3.5m-5.5 1.5l3-10" />
                  </svg>
                  <!-- Alerta -->
                  <svg *ngIf="currentBlock.type === 'alerta'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m0 3.75h.007M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  <!-- Imagen -->
                  <svg *ngIf="currentBlock.type === 'imagen'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
                    <circle cx="8.5" cy="9" r="1.5" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 15.5l-5-5L5 20.5" />
                  </svg>
                  <!-- Cuestionario -->
                  <svg *ngIf="currentBlock.type === 'cuestionario'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <!-- Arquitectura -->
                  <svg *ngIf="currentBlock.type === 'arquitectura'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="7" height="6" rx="1.5" />
                    <rect x="14" y="14" width="7" height="6" rx="1.5" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M10 7h4a2 2 0 012 2v5" />
                  </svg>
                  <!-- Modelo BD (ER) -->
                  <svg *ngIf="currentBlock.type === 'erd'" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <ellipse cx="12" cy="6" rx="7" ry="3" />
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
                  </svg>
                  <!-- Entrenador SQL -->
                  <span *ngIf="currentBlock.type === 'sql-lab'" class="font-mono text-[9px] font-black leading-none">SQL</span>
                </div>

                <span class="font-sans font-bold tracking-tight text-xs truncate max-w-[95px] sm:max-w-none">
                  {{ getBlockTypeDisplay(currentBlock.type) }}
                </span>

                <svg class="w-3.5 h-3.5 opacity-50 transition-transform duration-200"
                     [class.rotate-180]="isTypeDropdownOpen"
                     fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              <!-- Backdrop gris en la barra superior para cerrar al hacer clic afuera -->
              <div *ngIf="isTypeDropdownOpen" (click)="closeTypeDropdown()" class="fixed inset-0 z-[9998] bg-black/20"></div>

              <!-- Menú Flotante Cambiar Tipo (Fondo 100% sólido y minimalista) -->
              <div *ngIf="isTypeDropdownOpen"
                   (click)="$event.stopPropagation()"
                   [style.top.px]="dropdownTop"
                   [style.left.px]="dropdownLeft"
                   [style.backgroundColor]="theme === 'dark' ? '#121216' : '#ffffff'"
                   class="fixed w-56 z-[9999] rounded-2xl border p-2 animate-fade-in font-sans select-none"
                   [ngClass]="theme === 'dark'
                     ? 'bg-[#121216] border-white/[0.12] text-white shadow-[0_20px_50px_rgba(0,0,0,0.7)]'
                     : 'bg-white border-neutral-200 text-neutral-900 shadow-[0_18px_48px_rgba(0,0,0,0.16)]'">

                <div class="px-2.5 pt-1 pb-2 text-[10px] font-headline font-semibold uppercase tracking-[0.14em] border-b mb-1.5 flex items-center justify-between"
                     [ngClass]="theme === 'dark' ? 'border-white/[0.08] text-neutral-400' : 'border-neutral-100 text-neutral-400'">
                  <span>Formato del Bloque</span>
                  <span class="text-[9.5px] font-mono">Atajo</span>
                </div>

                <div class="space-y-0.5 text-[12px]">
                  <!-- H1 -->
                  <button type="button" (click)="changeType('titulo', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'titulo'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border font-headline text-[10px] font-extrabold"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">H1</span>
                      <span class="truncate">Título H1</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'titulo'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'titulo'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">T</kbd>
                  </button>

                  <!-- H2 -->
                  <button type="button" (click)="changeType('subtitulo', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'subtitulo'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border font-headline text-[10px] font-extrabold"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">H2</span>
                      <span class="truncate">Subtítulo H2</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'subtitulo'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'subtitulo'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">S</kbd>
                  </button>

                  <!-- Texto Normal -->
                  <button type="button" (click)="changeType('texto', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'texto'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h11" /></svg>
                      </span>
                      <span class="truncate">Texto Párrafo</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'texto'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'texto'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">N</kbd>
                  </button>

                  <!-- Código -->
                  <button type="button" (click)="changeType('codigo', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'codigo'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border font-mono text-[9.5px] font-bold"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">&lt;/&gt;</span>
                      <span class="truncate">Código Terminal</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'codigo'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'codigo'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">C</kbd>
                  </button>

                  <!-- Alerta -->
                  <button type="button" (click)="changeType('alerta', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'alerta'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m0 3.75h.007M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
                      </span>
                      <span class="truncate">Alerta Destacada</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'alerta'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'alerta'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">A</kbd>
                  </button>

                  <!-- 2 Columnas -->
                  <button type="button" (click)="changeType('columnas', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'columnas'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3.5" y="5" width="7" height="14" rx="1.5" /><rect x="13.5" y="5" width="7" height="14" rx="1.5" /></svg>
                      </span>
                      <span class="truncate">2 Columnas</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'columnas'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'columnas'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">2</kbd>
                  </button>

                  <!-- Imagen -->
                  <button type="button" (click)="changeType('imagen', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'imagen'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><circle cx="8.5" cy="9" r="1.5" /><path stroke-linecap="round" stroke-linejoin="round" d="M21 15.5l-5-5L5 20.5" /></svg>
                      </span>
                      <span class="truncate">Imagen</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'imagen'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'imagen'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">I</kbd>
                  </button>

                  <!-- Arquitectura -->
                  <button type="button" (click)="changeType('arquitectura', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'arquitectura'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="7" height="6" rx="1.5" /><rect x="14" y="14" width="7" height="6" rx="1.5" /><path stroke-linecap="round" stroke-linejoin="round" d="M10 7h4a2 2 0 012 2v5" /></svg>
                      </span>
                      <span class="truncate">Arquitectura</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'arquitectura'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'arquitectura'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">P</kbd>
                  </button>

                  <!-- Modelo BD (ER) -->
                  <button type="button" (click)="changeType('erd', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'erd'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="6" rx="7" ry="3" /><path stroke-linecap="round" stroke-linejoin="round" d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" /></svg>
                      </span>
                      <span class="truncate">Modelo BD (ER)</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'erd'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'erd'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">D</kbd>
                  </button>

                  <!-- Entrenador SQL -->
                  <button type="button" (click)="changeType('sql-lab', $event)"
                          class="w-full h-9 px-2.5 rounded-xl text-left font-semibold flex items-center justify-between cursor-pointer transition-colors"
                          [ngClass]="currentBlock.type === 'sql-lab'
                            ? (theme === 'dark' ? 'bg-white/[0.1] text-white' : 'bg-neutral-100 text-neutral-950')
                            : (theme === 'dark' ? 'hover:bg-white/[0.06] text-neutral-300 hover:text-white' : 'hover:bg-neutral-50 text-neutral-700 hover:text-neutral-950')">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border font-mono text-[8.5px] font-extrabold"
                            [ngClass]="theme === 'dark' ? 'bg-white/[0.04] border-white/[0.1] text-neutral-200' : 'bg-neutral-50 border-neutral-200/90 text-neutral-800'">SQL</span>
                      <span class="truncate">Entrenador SQL</span>
                    </div>
                    <svg *ngIf="currentBlock.type === 'sql-lab'" class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                    <kbd *ngIf="currentBlock.type !== 'sql-lab'" class="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono border shrink-0"
                         [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-400' : 'border-neutral-200 bg-neutral-50 text-neutral-400'">Q</kbd>
                  </button>
                </div>
              </div>
            </div>

            <!-- Separador -->
            <div class="h-4 w-px mx-0.5 shrink-0" [ngClass]="theme === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'"></div>

            <!-- ════ CLUSTER 2: BOTÓN IA ROTBOT ════ -->
            <button type="button"
                    (click)="triggerAction('ai', null, $event)"
                    title="Asistente RotBot IA para este bloque"
                    class="h-8 px-3 rounded-full text-xs font-headline font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 active:scale-95 group"
                    [ngClass]="theme === 'dark' 
                      ? 'text-neutral-200 hover:text-white hover:bg-neutral-800/80' 
                      : 'text-neutral-700 hover:text-black hover:bg-white'">
              <svg class="w-4 h-4 text-red-500 transition-transform group-hover:rotate-12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 2.5l1.6 4.9 4.9 1.6-4.9 1.6L10 15.5l-1.6-4.9-4.9-1.6 4.9-1.6zM17 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
              </svg>
              <span class="tracking-wide text-xs">IA</span>
            </button>

            <!-- Separador -->
            <div class="h-4 w-px mx-0.5 shrink-0" [ngClass]="theme === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'"></div>

            <!-- ════ CLUSTER 3: FORMATO DE TEXTO (B, I, COLOR ROJO) ════ -->
            <div class="flex items-center gap-1 shrink-0">
              
              <!-- Negrita (B) -->
              <button type="button"
                      (click)="triggerAction('bold', null, $event)"
                      title="Negrita (Ctrl + B)"
                      class="w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer font-serif font-black text-sm leading-none"
                      [ngClass]="theme === 'dark' ? 'text-neutral-300 hover:text-white hover:bg-neutral-800/80' : 'text-neutral-700 hover:text-black hover:bg-white'">
                B
              </button>

              <!-- Cursiva (I) -->
              <button type="button"
                      (click)="triggerAction('italic', null, $event)"
                      title="Cursiva (Ctrl + I)"
                      class="w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer font-serif italic font-black text-sm leading-none"
                      [ngClass]="theme === 'dark' ? 'text-neutral-300 hover:text-white hover:bg-neutral-800/80' : 'text-neutral-700 hover:text-black hover:bg-white'">
                I
              </button>

              <!-- Resaltado Rojo -->
              <button type="button"
                      (click)="triggerAction('red', null, $event)"
                      title="Resaltar en rojo (Ctrl + Shift + D)"
                      class="h-8 px-2.5 rounded-full flex items-center gap-1.5 transition-all cursor-pointer"
                      [ngClass]="(libraryService.isRedTextActive$ | async) 
                        ? 'bg-red-500/15 text-red-500' 
                        : (theme === 'dark' ? 'text-neutral-300 hover:text-white hover:bg-neutral-800/80' : 'text-neutral-700 hover:text-black hover:bg-white')">
                <div class="flex flex-col items-center justify-center leading-none">
                  <span class="font-serif font-bold text-xs" [ngClass]="(libraryService.isRedTextActive$ | async) ? 'text-red-500 font-black' : ''">A</span>
                  <span class="w-3 h-0.5 rounded-full bg-red-500"></span>
                </div>
                <span class="text-xs font-sans font-semibold hidden md:inline">Rojo</span>
              </button>
            </div>

            <!-- Separador -->
            <div class="h-4 w-px mx-0.5 shrink-0" [ngClass]="theme === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'"></div>

            <!-- ════ CLUSTER 4: LECTURA EN VOZ ALTA (ROTBOT TTS) ════ -->
            <button type="button"
                    (click)="triggerAction('read', null, $event)"
                    [title]="(libraryService.isReadingBlock$ | async) ? 'Detener lectura en voz alta' : 'Escuchar bloque con RotBot'"
                    class="h-8 px-3 rounded-full text-xs font-headline font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 active:scale-95"
                    [ngClass]="(libraryService.isReadingBlock$ | async) 
                      ? 'bg-red-500/15 text-red-400 animate-pulse' 
                      : (theme === 'dark' ? 'text-neutral-300 hover:text-white hover:bg-neutral-800/80' : 'text-neutral-700 hover:text-black hover:bg-white')">
              <svg *ngIf="!(libraryService.isReadingBlock$ | async)" class="w-4 h-4 shrink-0 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.414 0-.75-.336-.75-.75V8.25c0-.414.336-.75.75-.75h2.24z" />
              </svg>
              <div *ngIf="libraryService.isReadingBlock$ | async" class="flex items-center gap-0.5 h-3 shrink-0">
                <span class="w-0.5 bg-red-400 rounded-full animate-voice-bar h-2"></span>
                <span class="w-0.5 bg-red-400 rounded-full animate-voice-bar h-3" style="animation-delay: 0.1s"></span>
                <span class="w-0.5 bg-red-400 rounded-full animate-voice-bar h-1.5" style="animation-delay: 0.2s"></span>
              </div>
              <span class="text-xs font-sans font-semibold">{{ (libraryService.isReadingBlock$ | async) ? 'Parar' : 'Leer' }}</span>
            </button>

            <!-- Separador -->
            <div class="h-4 w-px mx-0.5 shrink-0" [ngClass]="theme === 'dark' ? 'bg-neutral-800' : 'bg-neutral-200'"></div>

            <!-- ════ CLUSTER 5: ESTRUCTURA & ACCIONES (+ TEXTO DEBAJO, REORDENAR, DUPLICAR, ELIMINAR) ════ -->
            <div class="flex items-center gap-1 shrink-0">
              
              <!-- + Texto debajo -->
              <button type="button"
                      (click)="triggerAction('addBelow', null, $event)"
                      title="Añadir bloque de texto debajo"
                      class="h-8 px-3 rounded-full text-xs font-headline font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 active:scale-95"
                      [ngClass]="theme === 'dark' 
                        ? 'text-neutral-200 hover:text-white hover:bg-neutral-800/80' 
                        : 'text-neutral-700 hover:text-black hover:bg-white'">
                <svg class="w-4 h-4 opacity-80" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                <span class="text-xs font-sans font-semibold hidden lg:inline">Bloque</span>
              </button>

              <!-- Subir / Bajar -->
              <button type="button"
                      (click)="triggerAction('moveUp', null, $event)"
                      [disabled]="(libraryService.activeBlockIndex$ | async)! <= 0"
                      title="Mover bloque arriba"
                      class="w-8 h-8 flex items-center justify-center rounded-full disabled:opacity-25 transition-all cursor-pointer"
                      [ngClass]="theme === 'dark' ? 'text-neutral-400 hover:text-white hover:bg-neutral-800/80' : 'text-neutral-600 hover:text-black hover:bg-white'">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5" />
                </svg>
              </button>
              <button type="button"
                      (click)="triggerAction('moveDown', null, $event)"
                      [disabled]="(libraryService.activeBlockIndex$ | async)! >= ((libraryService.totalBlocksCount$ | async)! - 1)"
                      title="Mover bloque abajo"
                      class="w-8 h-8 flex items-center justify-center rounded-full disabled:opacity-25 transition-all cursor-pointer"
                      [ngClass]="theme === 'dark' ? 'text-neutral-400 hover:text-white hover:bg-neutral-800/80' : 'text-neutral-600 hover:text-black hover:bg-white'">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              <!-- Duplicar -->
              <button type="button"
                      (click)="triggerAction('duplicate', null, $event)"
                      title="Duplicar bloque"
                      class="w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95"
                      [ngClass]="theme === 'dark' 
                        ? 'text-neutral-400 hover:text-white hover:bg-neutral-800/80' 
                        : 'text-neutral-600 hover:text-black hover:bg-white'">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <rect x="8" y="8" width="12" height="12" rx="2.5" stroke-linecap="round" stroke-linejoin="round" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16 8V5.5A2.5 2.5 0 0013.5 3h-8A2.5 2.5 0 005.5 16H8" />
                </svg>
              </button>

              <!-- Eliminar -->
              <button type="button"
                      (click)="triggerAction('delete', null, $event)"
                      title="Eliminar bloque"
                      class="w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95"
                      [ngClass]="theme === 'dark' 
                        ? 'text-neutral-400 hover:text-red-400 hover:bg-red-500/15' 
                        : 'text-neutral-500 hover:text-red-600 hover:bg-red-50'">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                </svg>
              </button>
            </div>

          </div>
        </ng-container>

        <!-- Tiempo de Sesión en Vivo -->
        <div *ngIf="!(activeTab === 'library' && isNotesView)"
             class="relative overflow-hidden hidden md:inline-flex h-9 items-center gap-2 px-3 rounded-xl border text-xs font-headline transition-colors select-none"
             [ngClass]="((sessionTimeLeft$ | async) || 0) > 0 && ((sessionTimeLeft$ | async) || 0) < 900
               ? (theme === 'dark' ? 'bg-red-950/25 border-red-500/35 text-red-300' : 'bg-red-50/80 border-red-200 text-red-700')
               : (theme === 'dark' ? 'bg-white/[0.03] border-white/[0.08] text-neutral-400' : 'bg-neutral-50/80 border-neutral-200/90 text-neutral-600')"
             [title]="getSessionTooltip((sessionExpiresAt$ | async))">
          <svg class="w-3.5 h-3.5 shrink-0 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l3.5 2m5.5-2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span class="text-[10px] font-medium uppercase tracking-[0.12em] opacity-65">Sesión</span>
          <span class="font-mono font-semibold text-[11.5px] tabular-nums tracking-tight"
                [ngClass]="((sessionTimeLeft$ | async) || 0) > 0 && ((sessionTimeLeft$ | async) || 0) < 900
                  ? ''
                  : (theme === 'dark' ? 'text-white' : 'text-neutral-950')">
            {{ formatSessionTime((sessionTimeLeft$ | async) || 0) }}
          </span>
          <!-- Barra de progreso sutil integrada en el borde inferior -->
          <div class="absolute inset-x-0 bottom-0 h-[2px]"
               [ngClass]="theme === 'dark' ? 'bg-white/[0.06]' : 'bg-neutral-200/70'">
            <div class="h-full transition-all duration-1000 ease-linear"
                 [style.width.%]="(sessionProgress$ | async) || 0"
                 [ngClass]="((sessionTimeLeft$ | async) || 0) > 0 && ((sessionTimeLeft$ | async) || 0) < 900
                   ? 'bg-red-500'
                   : (theme === 'dark' ? 'bg-white/60' : 'bg-neutral-900/75')"></div>
          </div>
        </div>

        <!-- Separador sutil entre utilidades y cuenta -->
        <div *ngIf="!(activeTab === 'library' && isNotesView)"
             class="hidden sm:block h-4 w-px mx-0.5 shrink-0"
             [ngClass]="theme === 'dark' ? 'bg-white/[0.1]' : 'bg-neutral-200'"></div>

        <!-- User Chip Minimalista -->
        <button *ngIf="!(activeTab === 'library' && isNotesView)"
                type="button"
                (click)="tabChange.emit('config')"
                title="Configuración de usuario"
                class="hidden sm:inline-flex h-9 items-center gap-2.5 pl-1.5 pr-3 rounded-xl border cursor-pointer transition-all duration-200 active:scale-[0.98]"
                [ngClass]="theme === 'dark'
                  ? 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.07] hover:border-white/[0.16] text-neutral-200 hover:text-white'
                  : 'bg-white border-neutral-200/90 hover:bg-neutral-50 hover:border-neutral-300 text-neutral-900'">
          <span class="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-headline font-bold tracking-tight shrink-0"
                [ngClass]="theme === 'dark' ? 'bg-white text-black' : 'bg-neutral-950 text-white force-white'">
            {{ userInitials }}
          </span>
          <span class="text-[12.5px] font-headline font-semibold truncate max-w-[140px] tracking-tight">{{ userName }}</span>
        </button>

        <!-- Theme Toggle Button -->
        <button (click)="themeChange.emit()"
                class="w-9 h-9 rounded-xl flex items-center justify-center border transition-all duration-200 cursor-pointer active:scale-95 shrink-0"
                [ngClass]="theme === 'dark'
                  ? 'bg-white/[0.03] border-white/[0.08] text-neutral-300 hover:text-white hover:bg-white/[0.07] hover:border-white/[0.16]'
                  : 'bg-white border-neutral-200/90 text-neutral-700 hover:text-black hover:bg-neutral-50 hover:border-neutral-300'"
                title="Cambiar tema">
          <!-- Moon Icon (Light Mode) -->
          <svg *ngIf="theme === 'light'" class="w-4 h-4 text-neutral-800" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
          </svg>
          <!-- Sun Icon (Dark Mode) -->
          <svg *ngIf="theme === 'dark'" class="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
          </svg>
        </button>

      </div>
    </header>

  `,
  styles: [`
    @keyframes voiceBar {
      0%, 100% { height: 4px; }
      50% { height: 14px; }
    }
    .animate-voice-bar {
      animation: voiceBar 0.45s ease-in-out infinite alternate;
    }
  `]
})
export class DashAiSearchComponent {
  public libraryService = inject(LibraryService);
  private authService = inject(AuthService);
  private sessionTimer = inject(SessionTimerService);

  sessionTimeLeft$ = this.sessionTimer.sessionTimeLeft$;
  sessionProgress$ = this.sessionTimer.sessionProgress$;
  sessionExpiresAt$ = this.sessionTimer.sessionExpiresAt$;

  formatSessionTime(seconds: number): string {
    if (!seconds || seconds <= 0) return '--:--';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return h > 0 ? `${h}h ${pad(m)}m ${pad(s)}s` : `${pad(m)}m ${pad(s)}s`;
  }

  getSessionTooltip(expiresAt: Date | null): string {
    if (!expiresAt) return 'Tiempo restante de sesión activa';
    const formatted = expiresAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `Sesión activa · Expira a las ${formatted}`;
  }

  get userName(): string {
    const user = this.authService.currentUser();
    return user?.nombre || 'Santiago';
  }

  get userInitials(): string {
    const name = this.userName.trim();
    if (!name) return 'SA';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  tabs$ = this.libraryService.tabs$;
  activeTabId$ = this.libraryService.activeTabId$;
  selectedNotebook$ = this.libraryService.selectedNotebook$;
  selectedFolder$ = this.libraryService.selectedFolder$;
  searchQuery$ = this.libraryService.searchQuery$;
  activeBlockMeta$ = this.libraryService.activeBlockMeta$;

  isTypeDropdownOpen = false;
  dropdownTop = 0;
  dropdownLeft = 0;

  @Input() theme = 'light';
  @Input() activeTab = 'dashboard';
  @Input() isNotesView: boolean = false;
  @Input() rotbotMode: RotbotMode = 'charla';
  @Output() rotbotModeChange = new EventEmitter<RotbotMode>();
  @Input() rotbotMuted: boolean = false;
  @Output() rotbotMutedChange = new EventEmitter<boolean>();

  @Output() tabChange = new EventEmitter<string>();
  @Output() themeChange = new EventEmitter<void>();
  @Output() toggleSidebar = new EventEmitter<void>();

  @HostListener('document:click')
  onDocumentClick() {
    this.isTypeDropdownOpen = false;
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onWindowChange() {
    if (this.isTypeDropdownOpen) {
      this.isTypeDropdownOpen = false;
    }
  }

  @HostListener('window:keydown', ['$event'])
  onDropdownKeydown(event: KeyboardEvent) {
    if (!this.isTypeDropdownOpen) return;
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      this.isTypeDropdownOpen = false;
    } else if (key === 't') {
      this.changeType('titulo', event);
    } else if (key === 's') {
      this.changeType('subtitulo', event);
    } else if (key === 'n') {
      this.changeType('texto', event);
    } else if (key === 'c') {
      this.changeType('codigo', event);
    } else if (key === 'a') {
      this.changeType('alerta', event);
    } else if (key === '2') {
      this.changeType('columnas', event);
    } else if (key === 'i') {
      this.changeType('imagen', event);
    }
  }

  toggleTypeDropdown(event: Event) {
    event.stopPropagation();
    if (this.isTypeDropdownOpen) {
      this.isTypeDropdownOpen = false;
      return;
    }
    const btn = (event.currentTarget as HTMLElement) || (event.target as HTMLElement);
    if (btn) {
      const rect = btn.getBoundingClientRect();
      this.dropdownTop = rect.bottom + 6;
      const screenWidth = typeof window !== 'undefined' ? window.innerWidth : 800;
      const dropdownWidth = 160;
      let left = rect.left;
      if (left + dropdownWidth > screenWidth - 12) {
        left = screenWidth - dropdownWidth - 12;
      }
      this.dropdownLeft = Math.max(12, left);
    }
    this.isTypeDropdownOpen = true;
  }

  closeTypeDropdown() {
    this.isTypeDropdownOpen = false;
  }

  changeType(type: any, event: Event) {
    event.stopPropagation();
    this.isTypeDropdownOpen = false;
    this.libraryService.triggerBlockAction('changeType', type);
  }

  triggerAction(action: string, payload?: any, event?: Event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    this.libraryService.triggerBlockAction(action, payload);
  }

  getBlockTypeLabel(type: string): string {
    switch (type) {
      case 'titulo': return 'TÍTULO';
      case 'subtitulo': return 'SUBTÍTULO';
      case 'codigo': return 'CÓDIGO';
      case 'alerta': return 'ALERTA';
      case 'texto': return 'TEXTO';
      case 'columnas': return '2 COLUMNAS';
      case 'imagen': return 'IMAGEN';
      case 'cuestionario': return 'CUESTIONARIO';
      case 'arquitectura': return 'ARQUITECTURA';
      case 'erd': return 'MODELO BD';
      case 'sql-lab': return 'SQL LAB';
      default: return 'BLOQUE';
    }
  }

  getBlockTypeDisplay(type: string): string {
    switch (type) {
      case 'titulo': return 'Título H1';
      case 'subtitulo': return 'Subtítulo H2';
      case 'codigo': return 'Código';
      case 'alerta': return 'Alerta';
      case 'texto': return 'Texto';
      case 'columnas': return '2 Columnas';
      case 'imagen': return 'Imagen';
      case 'cuestionario': return 'Cuestionario';
      case 'arquitectura': return 'Arquitectura';
      case 'erd': return 'Modelo BD (ER)';
      case 'sql-lab': return 'Entrenador SQL';
      default: return 'Bloque';
    }
  }

  getBlockTypeIconColorClass(type: string): string {
    switch (type) {
      case 'titulo': return 'text-blue-500 dark:text-blue-400';
      case 'subtitulo': return 'text-sky-500 dark:text-sky-400';
      case 'codigo': return 'text-indigo-500 dark:text-indigo-400';
      case 'alerta': return 'text-amber-500 dark:text-amber-400';
      case 'texto': return 'text-neutral-600 dark:text-neutral-300';
      case 'columnas': return 'text-purple-500 dark:text-purple-400';
      case 'imagen': return 'text-emerald-500 dark:text-emerald-400';
      case 'cuestionario': return 'text-red-500 dark:text-red-400';
      case 'arquitectura': return 'text-neutral-800 dark:text-white';
      case 'erd': return 'text-neutral-800 dark:text-white';
      case 'sql-lab': return 'text-neutral-800 dark:text-white';
      default: return 'text-neutral-500';
    }
  }

  getBlockTypeBadgeClass(type: string): string {
    if (this.theme === 'dark') {
      switch (type) {
        case 'titulo': return 'bg-blue-500/15 border-blue-500/40 text-blue-300';
        case 'subtitulo': return 'bg-sky-500/15 border-sky-500/40 text-sky-300';
        case 'codigo': return 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300';
        case 'alerta': return 'bg-amber-500/15 border-amber-500/40 text-amber-300';
        case 'columnas': return 'bg-purple-500/15 border-purple-500/40 text-purple-300';
        case 'imagen': return 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300';
        case 'cuestionario': return 'bg-red-500/15 border-red-500/40 text-red-300';
        default: return 'bg-neutral-800 border-neutral-700 text-neutral-200';
      }
    } else {
      switch (type) {
        case 'titulo': return 'bg-blue-50 border-blue-200 text-blue-700';
        case 'subtitulo': return 'bg-sky-50 border-sky-200 text-sky-700';
        case 'codigo': return 'bg-indigo-50 border-indigo-200 text-indigo-700';
        case 'alerta': return 'bg-amber-50 border-amber-200 text-amber-700';
        case 'columnas': return 'bg-purple-50 border-purple-200 text-purple-700';
        case 'imagen': return 'bg-emerald-50 border-emerald-200 text-emerald-700';
        case 'cuestionario': return 'bg-red-50 border-red-200 text-red-700';
        default: return 'bg-neutral-100 border-neutral-200 text-neutral-800';
      }
    }
  }

  get currentLabel() {
    return TAB_LABELS[this.activeTab] || 'Panel';
  }

  get isMobileScreen(): boolean {
    return typeof window !== 'undefined' && window.innerWidth < 768;
  }
}
