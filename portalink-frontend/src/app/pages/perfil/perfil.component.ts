import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="h-screen h-[100dvh] overflow-hidden flex flex-col md:flex-row font-sans relative"
         [ngClass]="isDark ? 'bg-[#0a0a0a] text-neutral-100' : 'bg-white text-neutral-900'">

      <!-- ══════════════════════════════════════
           MOBILE BACKDROP OVERLAY
      ══════════════════════════════════════ -->
      <div *ngIf="isMobileDrawerOpen"
           (click)="isMobileDrawerOpen = false"
           class="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden transition-opacity duration-300">
      </div>

      <!-- ══════════════════════════════════════
           LEFT SIDEBAR / MOBILE DRAWER (DASHBOARD MONOCHROME)
      ══════════════════════════════════════ -->
      <aside class="fixed md:static inset-y-0 left-0 z-50 shrink-0 flex flex-col h-full bg-[#0a0a0a] text-white border-r border-white/[0.07] overflow-hidden transition-transform duration-300 w-[240px]"
             [ngClass]="isMobileDrawerOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'">

        <!-- Brand Header -->
        <div class="h-16 px-4 border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <a routerLink="/" class="flex items-center gap-2.5 no-underline min-w-0">
            <img src="assets/icons/navbar-logodark.png" class="w-8 h-8 object-contain shrink-0" alt="PortaLink">
            <div class="min-w-0">
              <h1 class="text-[13px] font-headline font-bold tracking-[0.12em] uppercase text-white truncate m-0 leading-tight">PortaLink</h1>
              <span class="block text-[9px] uppercase tracking-[0.2em] font-medium text-neutral-500">Ajustes</span>
            </div>
          </a>
          <button type="button" (click)="isMobileDrawerOpen = false"
                  class="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/[0.07] border-none bg-transparent cursor-pointer"
                  aria-label="Cerrar menú">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Navigation Section -->
        <nav class="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto overflow-x-hidden">
          <div class="space-y-1">
            <p class="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-600 m-0">Cuenta</p>

            <!-- Mi Perfil -->
            <button type="button" (click)="setTab('profile')"
                    class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-headline transition-all duration-200 cursor-pointer border-none"
                    [ngClass]="activeTab === 'profile'
                      ? 'bg-white text-[#09090b] font-semibold shadow-sm'
                      : 'bg-transparent text-neutral-400 hover:text-white hover:bg-white/[0.07] font-medium'">
              <svg class="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"
                   [style.color]="activeTab === 'profile' ? '#09090b' : 'currentColor'"
                   [style.stroke]="activeTab === 'profile' ? '#09090b' : 'currentColor'">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span class="truncate" [style.color]="activeTab === 'profile' ? '#09090b' : 'inherit'">Mi Perfil</span>
            </button>

            <!-- Seguridad / Contraseña -->
            <button type="button" (click)="setTab('password')"
                    class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-headline transition-all duration-200 cursor-pointer border-none"
                    [ngClass]="activeTab === 'password'
                      ? 'bg-white text-[#09090b] font-semibold shadow-sm'
                      : 'bg-transparent text-neutral-400 hover:text-white hover:bg-white/[0.07] font-medium'">
              <svg class="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"
                   [style.color]="activeTab === 'password' ? '#09090b' : 'currentColor'"
                   [style.stroke]="activeTab === 'password' ? '#09090b' : 'currentColor'">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <span class="truncate" [style.color]="activeTab === 'password' ? '#09090b' : 'inherit'">Seguridad</span>
            </button>
          </div>

          <div class="space-y-1">
            <p class="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-600 m-0">Accesos</p>

            <!-- Certificados -->
            <a [routerLink]="['/certificados']"
               (click)="goToCertificados($event)"
               class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-headline font-medium text-neutral-400 hover:text-white hover:bg-white/[0.07] transition-all duration-200 no-underline cursor-pointer">
              <svg class="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 15l-2 5l-3 -2l-3 2l2 -5"></path>
                <circle cx="12" cy="9" r="6"></circle>
              </svg>
              <span class="truncate">Certificados</span>
            </a>

            <!-- Dashboard (solo Admin) -->
            <a *ngIf="isAdmin"
               [routerLink]="['/admin']"
               class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-headline font-medium text-neutral-400 hover:text-white hover:bg-white/[0.07] transition-all duration-200 no-underline cursor-pointer">
              <svg class="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              </svg>
              <span class="truncate">Dashboard</span>
            </a>
          </div>
        </nav>

        <!-- Minimalist User Card + Logout (mirrors dashboard sidebar) -->
        <div class="p-2.5 border-t border-white/[0.06] space-y-2 shrink-0 mb-16 md:mb-0">
          <div class="flex items-center gap-3 px-2.5 py-2 rounded-xl border border-white/[0.08] bg-transparent">
            <div class="w-[34px] h-[34px] rounded-[10px] bg-white text-[#09090b] flex items-center justify-center text-xs font-headline font-bold shrink-0"
                 style="background-color: #ffffff !important; color: #09090b !important;">
              {{ getUserInitials() }}
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-[12.5px] font-headline font-semibold text-white truncate m-0 leading-tight">
                {{ authService.currentUser()?.nombre || 'Usuario' }}
              </p>
              <p class="text-[11px] font-sans text-[#71717a] truncate m-0 mt-0.5 leading-tight">
                {{ isAdmin ? 'Administrador' : 'Usuario' }}
              </p>
            </div>
          </div>

          <button type="button" (click)="logout()"
                  class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-headline font-medium text-neutral-400 hover:text-white hover:bg-white/[0.07] transition-all duration-200 cursor-pointer border-none bg-transparent">
            <svg class="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
            </svg>
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      <!-- ══════════════════════════════════════
           MAIN CONTENT AREA
      ══════════════════════════════════════ -->
      <div class="flex-1 flex flex-col h-full min-w-0 overflow-hidden w-full">

        <!-- Top Bar -->
        <header class="h-16 shrink-0 border-b flex items-center justify-between px-4 sm:px-6 md:px-8 z-20 transition-colors"
                [ngClass]="isDark ? 'bg-[#0a0a0a] border-white/[0.07]' : 'bg-white border-neutral-200'">

          <div class="flex items-center gap-3 min-w-0">
            <!-- Mobile Menu Toggle -->
            <button type="button" (click)="isMobileDrawerOpen = !isMobileDrawerOpen"
                    class="md:hidden w-9 h-9 rounded-xl transition-all cursor-pointer border flex items-center justify-center shrink-0 active:scale-95"
                    [ngClass]="isDark ? 'bg-white/[0.04] border-white/[0.08] text-neutral-300 hover:text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:text-black'"
                    aria-label="Abrir menú">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <!-- Breadcrumb -->
            <div class="flex items-center gap-2 text-xs font-headline font-semibold uppercase tracking-[0.14em] truncate">
              <span class="hidden sm:inline" [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">Ajustes</span>
              <span class="hidden sm:inline opacity-35">/</span>
              <span class="truncate" [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">
                {{ activeTab === 'profile' ? 'Mi Perfil' : 'Seguridad' }}
              </span>
            </div>
          </div>

          <!-- Top Bar Actions -->
          <div class="flex items-center gap-2 shrink-0">
            <a *ngIf="isAdmin"
               [routerLink]="['/admin']"
               class="px-3 sm:px-4 py-2 rounded-full text-xs font-headline font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer no-underline"
               [ngClass]="isDark
                 ? 'border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] text-neutral-200'
                 : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-800'">
              <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              </svg>
              <span class="hidden sm:inline">Dashboard</span>
            </a>

            <a [routerLink]="['/']"
               class="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-headline font-semibold transition-all border-none cursor-pointer no-underline active:scale-95"
               [ngClass]="isDark ? 'btn-contrast-action-dark' : 'btn-contrast-action'">
              <span>Ver sitio</span>
              <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H18m0 0v4.5M18 6l-7.5 7.5M6 18h12"/>
              </svg>
            </a>
          </div>
        </header>

        <!-- Scrollable Content -->
        <main class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 pb-28 md:pb-10"
              [ngClass]="isDark ? 'bg-[#0a0a0a]' : 'bg-[#fafafa]'">
          <div class="max-w-3xl mx-auto w-full space-y-5 sm:space-y-6">

            <!-- ══════════════ TAB: MI PERFIL ══════════════ -->
            <div *ngIf="activeTab === 'profile'" class="tab-enter space-y-5">

              <!-- Section Header -->
              <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
                <div>
                  <p class="text-[11px] font-mono uppercase tracking-[0.16em] m-0"
                     [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">Resumen de Cuenta</p>
                  <h2 class="text-2xl sm:text-3xl font-headline font-bold tracking-tight m-0 mt-0.5"
                      [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">Información Personal</h2>
                </div>
                <span class="self-start sm:self-auto text-[11px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full border"
                      [ngClass]="isDark ? 'border-white/[0.1] text-neutral-300 bg-white/[0.03]' : 'border-neutral-200 text-neutral-600 bg-white'">
                  Sesión activa
                </span>
              </div>

              <!-- 1. Identity Card (Monochrome Minimalist) -->
              <div class="rounded-2xl border p-5 sm:p-6 transition-colors"
                   [ngClass]="isDark ? 'bg-[#121215] border-white/[0.08]' : 'bg-white border-neutral-200'">
                <div class="flex items-center gap-4 sm:gap-5">
                  <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-lg sm:text-xl font-headline font-bold shrink-0"
                       [ngClass]="isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white'"
                       [style.background-color]="isDark ? '#ffffff !important' : '#09090b !important'"
                       [style.color]="isDark ? '#09090b !important' : '#ffffff !important'">
                    {{ getUserInitials() }}
                  </div>

                  <div class="min-w-0 flex-1">
                    <h3 class="text-base sm:text-xl font-headline font-bold tracking-tight truncate m-0"
                        [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">
                      {{ authService.currentUser()?.nombre || 'Usuario PortaLink' }}
                    </h3>
                    <p class="text-xs sm:text-sm truncate m-0 mt-0.5"
                       [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-500'">
                      {{ authService.currentUser()?.email || 'Sin correo asociado' }}
                    </p>
                    <p class="text-[11px] font-mono uppercase tracking-wider m-0 mt-2"
                       [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">
                      {{ isAdmin ? 'Administrador' : 'Usuario' }} · Cuenta verificada
                    </p>
                  </div>
                </div>
              </div>

              <!-- 2. Certificaciones Banner (Monochrome) -->
              <div class="rounded-2xl border p-4 sm:p-5 transition-colors flex items-center justify-between gap-4"
                   [ngClass]="isDark ? 'bg-[#121215] border-white/[0.08]' : 'bg-white border-neutral-200'">
                <div class="flex items-center gap-3.5 min-w-0">
                  <div class="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                       [ngClass]="isDark ? 'bg-white/[0.04] border-white/[0.08] text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'">
                    <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 15l-2 5l-3 -2l-3 2l2 -5"></path>
                      <circle cx="12" cy="9" r="6"></circle>
                    </svg>
                  </div>
                  <div class="min-w-0">
                    <h4 class="text-sm sm:text-[15px] font-headline font-semibold truncate m-0"
                        [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">
                      Certificaciones Acreditadas
                    </h4>
                    <p class="text-xs truncate m-0 mt-0.5 hidden sm:block"
                       [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-500'">
                      Credenciales técnicas oficiales verificables.
                    </p>
                  </div>
                </div>

                <a [routerLink]="['/certificados']"
                   (click)="goToCertificados($event)"
                   class="px-4 py-2 rounded-full font-headline font-semibold text-xs border transition-colors flex items-center gap-1.5 no-underline cursor-pointer shrink-0"
                   [ngClass]="isDark
                     ? 'border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-white'
                     : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-900'">
                  <span>Ver</span>
                  <span class="hidden sm:inline">certificados</span>
                  <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"/>
                  </svg>
                </a>
              </div>

              <!-- 3. Datos de Contacto Form -->
              <div class="rounded-2xl border p-5 sm:p-7 transition-colors"
                   [ngClass]="isDark ? 'bg-[#121215] border-white/[0.08]' : 'bg-white border-neutral-200'">

                <div class="flex items-center justify-between pb-4 mb-5 border-b"
                     [ngClass]="isDark ? 'border-white/[0.06]' : 'border-neutral-100'">
                  <h3 class="text-sm sm:text-base font-headline font-semibold tracking-tight m-0"
                      [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">
                    Datos de Contacto
                  </h3>
                  <span class="text-[11px] font-mono uppercase tracking-wider"
                        [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">Editable</span>
                </div>

                <!-- Alerts -->
                <div *ngIf="profileSuccess"
                     class="mb-5 p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2"
                     [ngClass]="isDark ? 'bg-white/[0.05] border-white/[0.15] text-white' : 'bg-neutral-50 border-neutral-300 text-neutral-900'">
                  <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  <span>{{ profileSuccess }}</span>
                </div>
                <div *ngIf="profileError"
                     class="mb-5 p-3.5 rounded-xl border text-xs font-medium bg-red-500/10 border-red-500/25 text-red-600 flex items-center gap-2"
                     [ngClass]="isDark ? 'text-red-400' : 'text-red-700'">
                  <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <span>{{ profileError }}</span>
                </div>

                <form (submit)="onProfileSubmit($event)" class="space-y-4 sm:space-y-5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    <div>
                      <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                             [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                        Nombre Completo
                      </label>
                      <input type="text" [(ngModel)]="nombre" name="nombre" required
                             class="w-full text-sm font-medium px-4 py-3 rounded-xl border transition-colors focus:outline-none"
                             [ngClass]="isDark
                               ? 'bg-[#0a0a0a] border-white/[0.1] text-white focus:border-white/40'
                               : 'bg-neutral-50 border-neutral-200 text-neutral-900 focus:border-neutral-900 focus:bg-white'">
                    </div>

                    <div>
                      <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                             [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                        Correo Electrónico
                      </label>
                      <input type="email" [(ngModel)]="email" name="email" required
                             class="w-full text-sm font-medium px-4 py-3 rounded-xl border transition-colors focus:outline-none"
                             [ngClass]="isDark
                               ? 'bg-[#0a0a0a] border-white/[0.1] text-white focus:border-white/40'
                               : 'bg-neutral-50 border-neutral-200 text-neutral-900 focus:border-neutral-900 focus:bg-white'">
                    </div>

                    <div>
                      <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                             [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                        Teléfono
                      </label>
                      <input type="text" [(ngModel)]="telefono" name="telefono" required
                             class="w-full text-sm font-medium px-4 py-3 rounded-xl border transition-colors focus:outline-none"
                             [ngClass]="isDark
                               ? 'bg-[#0a0a0a] border-white/[0.1] text-white focus:border-white/40'
                               : 'bg-neutral-50 border-neutral-200 text-neutral-900 focus:border-neutral-900 focus:bg-white'">
                    </div>

                    <div>
                      <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                             [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                        Nivel de Acceso
                      </label>
                      <div class="w-full text-sm font-medium px-4 py-3 rounded-xl border flex items-center justify-between select-none"
                           [ngClass]="isDark ? 'bg-[#0a0a0a]/60 border-white/[0.06] text-neutral-300' : 'bg-neutral-100/70 border-neutral-200 text-neutral-700'">
                        <span>{{ isAdmin ? 'Administrador' : 'Usuario' }}</span>
                        <span class="text-[10px] font-mono uppercase tracking-wider"
                              [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">Activo</span>
                      </div>
                    </div>
                  </div>

                  <div class="pt-2 flex justify-end">
                    <button type="submit" [disabled]="submittingProfile"
                            class="w-full sm:w-auto px-7 py-3 rounded-full text-xs font-headline font-semibold uppercase tracking-wider transition-all border-none cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]"
                            [ngClass]="isDark ? 'btn-contrast-action-dark' : 'btn-contrast-action'">
                      <svg *ngIf="!submittingProfile" class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                      <svg *ngIf="submittingProfile" class="animate-spin w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                      </svg>
                      <span>{{ submittingProfile ? 'Guardando...' : 'Guardar Cambios' }}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <!-- ══════════════ TAB: SEGURIDAD / CONTRASEÑA ══════════════ -->
            <div *ngIf="activeTab === 'password'" class="tab-enter space-y-5">

              <div>
                <p class="text-[11px] font-mono uppercase tracking-[0.16em] m-0"
                   [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">Seguridad de la Cuenta</p>
                <h2 class="text-2xl sm:text-3xl font-headline font-bold tracking-tight m-0 mt-0.5"
                    [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">Cambiar Contraseña</h2>
              </div>

              <!-- Security Note (Monochrome) -->
              <div class="rounded-2xl border p-4 flex items-center gap-3"
                   [ngClass]="isDark ? 'bg-[#121215] border-white/[0.08] text-neutral-300' : 'bg-white border-neutral-200 text-neutral-600'">
                <svg class="w-4 h-4 shrink-0" [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-500'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                <p class="text-xs sm:text-[13px] m-0 leading-relaxed">
                  Usa al menos 8 caracteres combinando una mayúscula, un número y un carácter especial.
                </p>
              </div>

              <!-- Password Form Card -->
              <div class="rounded-2xl border p-5 sm:p-7 max-w-xl"
                   [ngClass]="isDark ? 'bg-[#121215] border-white/[0.08]' : 'bg-white border-neutral-200'">

                <div *ngIf="successMessage"
                     class="mb-5 p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2"
                     [ngClass]="isDark ? 'bg-white/[0.05] border-white/[0.15] text-white' : 'bg-neutral-50 border-neutral-300 text-neutral-900'">
                  <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  <span>{{ successMessage }}</span>
                </div>
                <div *ngIf="errorMessage"
                     class="mb-5 p-3.5 rounded-xl border text-xs font-medium bg-red-500/10 border-red-500/25 flex items-center gap-2"
                     [ngClass]="isDark ? 'text-red-400' : 'text-red-700'">
                  <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  <span>{{ errorMessage }}</span>
                </div>

                <form (submit)="onPasswordSubmit()" class="space-y-4 sm:space-y-5">
                  <div>
                    <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                           [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                      Contraseña Actual
                    </label>
                    <input type="password" name="currentPassword" [(ngModel)]="currentPassword" required placeholder="••••••••"
                           class="w-full text-sm font-medium px-4 py-3 rounded-xl border transition-colors focus:outline-none"
                           [ngClass]="isDark
                             ? 'bg-[#0a0a0a] border-white/[0.1] text-white focus:border-white/40'
                             : 'bg-neutral-50 border-neutral-200 text-neutral-900 focus:border-neutral-900 focus:bg-white'">
                  </div>

                  <div>
                    <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                           [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                      Nueva Contraseña
                    </label>
                    <input type="password" name="newPassword" [(ngModel)]="newPassword" required placeholder="Mínimo 8 caracteres"
                           class="w-full text-sm font-medium px-4 py-3 rounded-xl border transition-colors focus:outline-none"
                           [ngClass]="isDark
                             ? 'bg-[#0a0a0a] border-white/[0.1] text-white focus:border-white/40'
                             : 'bg-neutral-50 border-neutral-200 text-neutral-900 focus:border-neutral-900 focus:bg-white'">
                  </div>

                  <div>
                    <label class="block text-[11px] font-headline font-semibold uppercase tracking-wider mb-1.5"
                           [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-600'">
                      Confirmar Nueva Contraseña
                    </label>
                    <input type="password" name="confirmPassword" [(ngModel)]="confirmPassword" required placeholder="Repetir contraseña"
                           class="w-full text-sm font-medium px-4 py-3 rounded-xl border transition-colors focus:outline-none"
                           [ngClass]="isDark
                             ? 'bg-[#0a0a0a] border-white/[0.1] text-white focus:border-white/40'
                             : 'bg-neutral-50 border-neutral-200 text-neutral-900 focus:border-neutral-900 focus:bg-white'">
                  </div>

                  <div class="pt-2">
                    <button type="submit" [disabled]="submittingPassword"
                            class="w-full py-3 rounded-full text-xs font-headline font-semibold uppercase tracking-wider transition-all border-none cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.98]"
                            [ngClass]="isDark ? 'btn-contrast-action-dark' : 'btn-contrast-action'">
                      <svg *ngIf="!submittingPassword" class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                      </svg>
                      <svg *ngIf="submittingPassword" class="animate-spin w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                      </svg>
                      <span>{{ submittingPassword ? 'Actualizando...' : 'Actualizar Contraseña' }}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>

          </div>
        </main>
      </div>

      <!-- ══════════════════════════════════════
           MOBILE BOTTOM NAVIGATION (MONOCHROME)
      ══════════════════════════════════════ -->
      <nav class="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-xl select-none px-4 pt-2"
           [ngClass]="isDark ? 'bg-[#0a0a0a]/95 border-white/[0.08]' : 'bg-white/95 border-neutral-200'"
           style="padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));">
        <div class="flex items-center justify-around max-w-sm mx-auto">

          <button type="button" (click)="setTab('profile')"
                  class="flex flex-col items-center justify-center py-1 px-3 transition-all active:scale-90 cursor-pointer border-none bg-transparent">
            <div class="w-11 h-7 rounded-full flex items-center justify-center transition-colors"
                 [ngClass]="activeTab === 'profile'
                   ? (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')
                   : (isDark ? 'text-neutral-500' : 'text-neutral-400')">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"
                   [style.stroke]="activeTab === 'profile' ? (isDark ? '#09090b' : '#ffffff') : 'currentColor'">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
              </svg>
            </div>
            <span class="text-[10px] font-headline mt-1"
                  [ngClass]="activeTab === 'profile'
                    ? (isDark ? 'text-white font-semibold' : 'text-neutral-950 font-semibold')
                    : (isDark ? 'text-neutral-500' : 'text-neutral-500')">Perfil</span>
          </button>

          <button type="button" (click)="setTab('password')"
                  class="flex flex-col items-center justify-center py-1 px-3 transition-all active:scale-90 cursor-pointer border-none bg-transparent">
            <div class="w-11 h-7 rounded-full flex items-center justify-center transition-colors"
                 [ngClass]="activeTab === 'password'
                   ? (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')
                   : (isDark ? 'text-neutral-500' : 'text-neutral-400')">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"
                   [style.stroke]="activeTab === 'password' ? (isDark ? '#09090b' : '#ffffff') : 'currentColor'">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
            <span class="text-[10px] font-headline mt-1"
                  [ngClass]="activeTab === 'password'
                    ? (isDark ? 'text-white font-semibold' : 'text-neutral-950 font-semibold')
                    : (isDark ? 'text-neutral-500' : 'text-neutral-500')">Seguridad</span>
          </button>

          <a [routerLink]="['/certificados']"
             (click)="goToCertificados($event)"
             class="flex flex-col items-center justify-center py-1 px-3 transition-all active:scale-90 cursor-pointer no-underline">
            <div class="w-11 h-7 rounded-full flex items-center justify-center"
                 [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 15l-2 5l-3 -2l-3 2l2 -5"></path>
                <circle cx="12" cy="9" r="6"></circle>
              </svg>
            </div>
            <span class="text-[10px] font-headline mt-1 text-neutral-500">Diplomas</span>
          </a>

          <a *ngIf="isAdmin"
             [routerLink]="['/admin']"
             class="flex flex-col items-center justify-center py-1 px-3 transition-all active:scale-90 cursor-pointer no-underline">
            <div class="w-11 h-7 rounded-full flex items-center justify-center"
                 [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-400'">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
              </svg>
            </div>
            <span class="text-[10px] font-headline mt-1 text-neutral-500">Admin</span>
          </a>

        </div>
      </nav>

    </div>
  `,
  styles: [`
    .tab-enter { animation: tabEnter 0.2s ease-out forwards; }
    @keyframes tabEnter {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .btn-contrast-action {
      background-color: #09090b !important;
      color: #ffffff !important;
    }
    .btn-contrast-action * {
      color: #ffffff !important;
      stroke: #ffffff !important;
    }
    .btn-contrast-action:hover {
      background-color: #27272a !important;
    }
    .btn-contrast-action-dark {
      background-color: #ffffff !important;
      color: #09090b !important;
    }
    .btn-contrast-action-dark * {
      color: #09090b !important;
      stroke: #09090b !important;
    }
    .btn-contrast-action-dark:hover {
      background-color: #e4e4e7 !important;
    }
  `]
})
export class PerfilComponent implements OnInit, OnDestroy {
  authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private querySub!: Subscription;

  activeTab: 'profile' | 'password' = 'profile';
  isMobileDrawerOpen = false;

  // Form Fields (Password)
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  // Form Fields (Profile)
  nombre = '';
  email = '';
  telefono = '';

  // Password submission UI state
  submittingPassword = false;
  successMessage = '';
  errorMessage = '';

  // Profile submission UI state
  submittingProfile = false;
  profileSuccess = '';
  profileError = '';

  get isDark(): boolean {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('portfolio-theme') === 'dark';
    }
    return false;
  }

  get isAdmin(): boolean {
    const role = String(this.authService.currentUser()?.rol || '').toLowerCase();
    return role === 'admin' || role === 'administrador';
  }

  ngOnInit() {
    this.querySub = this.route.queryParams.subscribe(params => {
      this.activeTab = params['tab'] === 'password' ? 'password' : 'profile';
    });

    const user = this.authService.currentUser();
    if (user) {
      this.nombre = user.nombre || '';
      this.email = user.email || '';
      this.telefono = user.telefono || '';
    }
  }

  goToCertificados(event?: Event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.isMobileDrawerOpen = false;
    this.router.navigateByUrl('/certificados');
  }

  ngOnDestroy() {
    if (this.querySub) {
      this.querySub.unsubscribe();
    }
  }

  setTab(tab: 'profile' | 'password') {
    this.activeTab = tab;
    this.isMobileDrawerOpen = false;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'password' ? 'password' : null },
      queryParamsHandling: 'merge'
    });
  }

  getUserInitials(): string {
    const user = this.authService.currentUser();
    if (!user || !user.nombre) return 'U';
    const parts = user.nombre.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return user.nombre[0].toUpperCase();
  }

  onPasswordSubmit() {
    this.successMessage = '';
    this.errorMessage = '';

    if (!this.currentPassword || !this.newPassword || !this.confirmPassword) {
      this.errorMessage = 'Por favor completa todos los campos.';
      return;
    }

    if (this.newPassword.length < 8) {
      this.errorMessage = 'La nueva contraseña debe tener al menos 8 caracteres.';
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage = 'Las contraseñas nuevas no coinciden.';
      return;
    }

    this.submittingPassword = true;
    this.authService.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: () => {
        this.submittingPassword = false;
        this.successMessage = 'Contraseña actualizada exitosamente.';
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';

        setTimeout(() => {
          this.successMessage = '';
          this.setTab('profile');
        }, 2000);
      },
      error: (err) => {
        this.submittingPassword = false;
        this.errorMessage = err.error?.message || 'Error al intentar actualizar la contraseña.';
      }
    });
  }

  onProfileSubmit(event: Event) {
    event.preventDefault();
    this.profileSuccess = '';
    this.profileError = '';

    if (!this.nombre.trim() || !this.email.trim() || !this.telefono.trim()) {
      this.profileError = 'Por favor completa todos los campos.';
      return;
    }

    const emailVal = this.email.trim().toLowerCase();
    if (!emailVal.includes('@')) {
      this.profileError = 'El correo electrónico debe contener un "@".';
      return;
    }
    const allowedDomains = /@(gmail|hotmail|outlook|live|msn|yahoo|icloud|protonmail|proton|aol|zoho|gmx|yandex)\.[a-zA-Z]{2,}/;
    if (!allowedDomains.test(emailVal)) {
      this.profileError = 'Proveedor de correo inválido o no soportado (ej: gmail, hotmail, yahoo).';
      return;
    }

    const phoneVal = this.telefono.trim();
    const phoneRegex = /^[0-9+() -]{7,15}$/;
    if (!phoneRegex.test(phoneVal)) {
      this.profileError = 'Número de teléfono inválido (debe tener entre 7 y 15 dígitos numéricos).';
      return;
    }

    this.submittingProfile = true;
    this.authService.updateProfile(this.nombre, this.email, this.telefono).subscribe({
      next: (res) => {
        this.submittingProfile = false;
        this.profileSuccess = 'Perfil actualizado correctamente.';
        if (res.usuario) {
          this.nombre = res.usuario.nombre || '';
          this.email = res.usuario.email || '';
          this.telefono = res.usuario.telefono || '';
        }
        setTimeout(() => (this.profileSuccess = ''), 3000);
      },
      error: (err) => {
        this.submittingProfile = false;
        this.profileError = err.error?.message || 'Error al intentar actualizar el perfil.';
      }
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }
}
