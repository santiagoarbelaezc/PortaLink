import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { MessagesService } from '../../services/messages.service';
import { AuthService } from '../../services/auth.service';
import { CommandCenterService } from '../../services/command-center.service';
import { RotbotMode } from '../../services/robot-chat.service';

// Dashboard Components
import { DashAiSearchComponent } from '../../components/dashboard/dash-ai-search/dash-ai-search.component';
import { DashHomeComponent } from '../../components/dashboard/dash-home/dash-home.component';
import { DashMessagesComponent } from '../../components/dashboard/dash-messages/dash-messages.component';
import { DashUsersComponent } from '../../components/dashboard/dash-users/dash-users.component';
import { DashConfigComponent } from '../../components/dashboard/dash-config/dash-config.component';
import { DashFinancesComponent } from '../../components/dashboard/dash-finances/dash-finances.component';
import { DashItineraryComponent } from '../../components/dashboard/dash-itinerary/dash-itinerary.component';
import { DashLibraryComponent } from '../../components/dashboard/dash-library/dash-library.component';
import { DashRotbotComponent } from '../../components/dashboard/dash-rotbot/dash-rotbot.component';
import { DashDbViewerComponent } from '../../components/dashboard/dash-db-viewer/dash-db-viewer.component';
import { SessionTimerService } from '../../services/session-timer.service';
import { Subscription } from 'rxjs';

interface Tab {
  id: string;
  name: string;
  icon: string;
  section?: string;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    DashAiSearchComponent,
    DashHomeComponent,
    DashRotbotComponent,
    DashMessagesComponent,
    DashUsersComponent,
    DashConfigComponent,
    DashFinancesComponent,
    DashItineraryComponent,
    DashLibraryComponent,
    DashDbViewerComponent,
  ],
  template: `
    <div class="dash-shell h-[100dvh] h-screen max-h-[100dvh] max-h-screen w-full flex relative overflow-hidden" [class.sidebar-collapsed]="isSidebarCollapsed">

      <!-- ══════════════════════════════════════
           DESKTOP SIDEBAR (HIGH CONTRAST SLATE & RED)
      ══════════════════════════════════════ -->
      <aside class="dash-sidebar fixed top-0 left-0 h-screen z-[200] flex flex-col">

        <!-- Botón Toggle en el borde -->
        <button class="sidebar-toggle" (click)="handleToggleSidebar()" [title]="isSidebarCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'">
          <span class="material-symbols-rounded" style="font-size: 16px;">
            {{ isSidebarCollapsed ? 'chevron_right' : 'chevron_left' }}
          </span>
        </button>

        <!-- Items de Navegación -->
        <nav class="sidebar-nav">
          <!-- Botón Destacado de Inicio (Minimalista Monocromático) -->
          <button (click)="setTab('dashboard')"
                  class="sidebar-home-btn group/home"
                  [class.sidebar-home-btn--active]="activeTab === 'dashboard'"
                  title="Inicio · Vista General">
            <div class="sidebar-home-icon-box">
              <span class="material-symbols-rounded sidebar-home-icon">home</span>
            </div>
            <div class="flex flex-col min-w-0 flex-1" *ngIf="!isSidebarCollapsed">
              <span class="sidebar-home-title">Inicio</span>
              <span class="sidebar-home-sub">Panel principal</span>
            </div>
            <span *ngIf="activeTab !== 'dashboard' && !isSidebarCollapsed"
                  class="material-symbols-rounded sidebar-home-chevron group-hover/home:translate-x-0.5 transition-all">
              arrow_forward
            </span>
          </button>

          <ng-container *ngFor="let tab of tabs; let i = index">
            <ng-container *ngIf="tab.id !== 'dashboard'">
              <!-- Section Header: Navegación -->
              <p *ngIf="i === 1 && !isSidebarCollapsed" class="sidebar-nav-label" style="margin-top: 8px;">
                <span>Navegación</span>
              </p>

              <!-- Section Divider: Herramientas -->
              <p *ngIf="tab.section === 'herramientas' && (i === 0 || tabs[i-1].section !== 'herramientas') && !isSidebarCollapsed"
                 class="sidebar-nav-label" style="margin-top: 12px;">
                <span>Herramientas</span>
              </p>

              <button (click)="setTab(tab.id)"
                      class="sidebar-nav-item group/nav"
                      [class.sidebar-nav-item--active]="activeTab === tab.id"
                      [title]="tab.name">
                <span class="material-symbols-rounded sidebar-nav-icon">{{ tab.icon }}</span>
                <span class="sidebar-nav-label-text">{{ tab.name }}</span>
                
                <!-- Badges -->
                <span *ngIf="tab.id === 'messages' && unreadMessages > 0 && activeTab !== 'messages' && !isSidebarCollapsed"
                      class="ml-auto px-1.5 py-0.5 rounded-full bg-white text-[#09090b] text-[10px] font-bold leading-none">
                  {{ unreadMessages }}
                </span>
              </button>
            </ng-container>
          </ng-container>
        </nav>

        <!-- Perfil de Usuario en el pie del sidebar (Minimalista Monocromático) -->
        <div class="sidebar-user-card cursor-pointer group/user" (click)="setTab('config')" title="Ajustes de cuenta">
          <div class="sidebar-avatar">
            <span>{{ getUserInitials() }}</span>
          </div>
          <div class="sidebar-user-info flex-1" *ngIf="!isSidebarCollapsed">
            <span class="sidebar-username">{{ getUserName() }}</span>
            <span class="sidebar-role">Administrador</span>
          </div>
          <span *ngIf="!isSidebarCollapsed"
                class="material-symbols-rounded sidebar-user-chevron group-hover/user:translate-x-0.5 transition-all">
            chevron_right
          </span>
        </div>

        <!-- Logout Button (Monocromático) -->
        <div class="p-2.5 border-t border-white/[0.06] shrink-0 relative z-10">
          <button (click)="logout()" class="sidebar-nav-item text-neutral-400 hover:text-white hover:bg-white/[0.07]" [title]="'Cerrar Sesión'">
            <span class="material-symbols-rounded sidebar-nav-icon text-neutral-400">logout</span>
            <span class="sidebar-nav-label-text" *ngIf="!isSidebarCollapsed">Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      <!-- ══════════════════════════════════════
           MAIN AREA (DASH CONTENT)
      ══════════════════════════════════════ -->
      <div class="dash-content flex-1 flex flex-col h-full max-h-full min-h-0 min-w-0 overflow-hidden"
           [style.margin-left]="isMobileScreen ? '0px' : (isSidebarCollapsed ? '68px' : '240px')">

        <!-- Top Bar (AI Search & Rotbot Dynamic Header) -->
        <app-dash-ai-search
          [theme]="currentTheme"
          [activeTab]="activeTab"
          [isNotesView]="isNotesView"
          [(rotbotMode)]="rotbotMode"
          [(rotbotMuted)]="rotbotMuted"
          (tabChange)="setTab($event)"
          (themeChange)="toggleTheme()"
          (toggleSidebar)="handleToggleSidebar()">
        </app-dash-ai-search>

        <!-- Content -->
        <main class="flex-1 min-h-0 min-w-0 w-full max-w-full relative z-10 dash-scroll-viewport no-scrollbar touch-pan-y"
              style="-webkit-overflow-scrolling: touch;"
              [ngClass]="[
                isDark ? 'bg-[#0a0a0a]' : 'bg-white',
                activeTab === 'rotbot'
                  ? 'overflow-hidden flex flex-col justify-between items-center h-full p-2 sm:p-3 md:p-5 lg:p-6 pb-[76px] md:pb-6' 
                  : (activeTab === 'library' && isNotesView
                      ? 'overflow-y-auto overflow-x-hidden px-2 py-2 sm:p-4 md:p-6 pb-20 md:pb-8'
                      : 'overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 pb-32 md:pb-8')
              ]">
          <div [ngClass]="activeTab === 'rotbot' ? 'w-full h-full flex flex-col justify-between items-center min-h-0 min-w-0' : 'w-full max-w-full min-w-0'">

            <app-dash-home
              *ngIf="activeTab === 'dashboard'"
              [theme]="currentTheme"
              (tabChange)="setTab($event)">
            </app-dash-home>

            <app-dash-rotbot
              *ngIf="activeTab === 'rotbot'"
              class="w-full h-full flex flex-col justify-between min-h-0"
              [theme]="currentTheme"
              [(isMuted)]="rotbotMuted">
            </app-dash-rotbot>

            <app-dash-itinerary
              *ngIf="activeTab === 'itinerary'"
              [theme]="currentTheme">
            </app-dash-itinerary>

            <app-dash-messages
              *ngIf="activeTab === 'messages'"
              [theme]="currentTheme"
              (dataChange)="refreshBadges()">
            </app-dash-messages>

            <app-dash-users
              *ngIf="activeTab === 'users'"
              [theme]="currentTheme">
            </app-dash-users>

            <app-dash-config
              *ngIf="activeTab === 'config'"
              [theme]="currentTheme">
            </app-dash-config>

            <app-dash-finances
              *ngIf="activeTab === 'finances'"
              [theme]="currentTheme">
            </app-dash-finances>

            <app-dash-library
              *ngIf="activeTab === 'library'"
              [theme]="currentTheme"
              (inNotesViewChange)="onNotesViewChange($event)">
            </app-dash-library>

            <app-dash-db-viewer
              *ngIf="activeTab === 'db-viewer'"
              [theme]="currentTheme">
            </app-dash-db-viewer>

          </div>
        </main>

      </div>

      <!-- ══════════════════════════════════════
           MONOCHROME MOBILE BOTTOM SHEET MENU (ADAPTS TO LIGHT/DARK THEME)
      ══════════════════════════════════════ -->
      <!-- Backdrop -->
      <div *ngIf="isMobileDrawerOpen"
           (click)="isMobileDrawerOpen = false"
           class="fixed inset-0 z-40 md:hidden backdrop-enter transition-opacity"
           [ngClass]="isDark ? 'bg-black/80 backdrop-blur-sm' : 'bg-black/45 backdrop-blur-xs'">
      </div>

      <!-- Sheet Container -->
      <div *ngIf="isMobileDrawerOpen"
           class="mobile-dashboard-sheet fixed bottom-0 left-0 right-0 z-50 md:hidden rounded-t-[28px] max-h-[88dvh] overflow-y-auto sheet-enter select-none flex flex-col transition-colors duration-200 border-t shadow-2xl"
           [ngClass]="isDark
             ? 'bg-[#0a0a0a] text-neutral-100 border-[#222226] shadow-[0_-16px_50px_rgba(0,0,0,0.92)]'
             : 'bg-white text-neutral-900 border-neutral-200/90 shadow-[0_-16px_40px_rgba(0,0,0,0.14)]'"
           style="padding-bottom: max(20px, env(safe-area-inset-bottom, 20px));">
        
        <!-- Top Drag Pill -->
        <div class="w-10 h-1 rounded-full mx-auto mt-3 mb-2 shrink-0 transition-colors"
             [ngClass]="isDark ? 'bg-neutral-700' : 'bg-neutral-300'">
        </div>

        <!-- Header: Brand & Controls (Monochrome) -->
        <div class="px-5 py-2.5 flex items-center justify-between border-b shrink-0 transition-colors"
             [ngClass]="isDark ? 'border-neutral-800/80' : 'border-neutral-200/80'">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-headline font-black text-xs border shadow-xs"
                 [ngClass]="isDark ? 'bg-white text-[#09090b] border-white' : 'bg-[#09090b] text-white border-[#09090b]'">
              PL
            </div>
            <div>
              <h2 class="text-sm font-headline font-extrabold tracking-tight m-0"
                  [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">
                PortaLink Hub
              </h2>
              <p class="text-[10px] m-0 font-medium" [ngClass]="isDark ? 'text-neutral-400' : 'text-neutral-500'">Panel de control</p>
            </div>
          </div>
          
          <!-- Controls: Theme toggle & Close -->
          <div class="flex items-center gap-1.5">
            <button (click)="toggleTheme()"
                    class="w-9 h-9 rounded-xl flex items-center justify-center border transition-all active:scale-95 cursor-pointer"
                    [ngClass]="isDark
                      ? 'bg-neutral-900 hover:bg-neutral-800 text-neutral-200 border-neutral-800'
                      : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border-neutral-200'"
                    [title]="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'">
              <span class="material-symbols-rounded text-[18px]">{{ isDark ? 'light_mode' : 'dark_mode' }}</span>
            </button>
            <button (click)="isMobileDrawerOpen = false"
                    class="w-9 h-9 rounded-xl flex items-center justify-center border transition-all active:scale-95 cursor-pointer"
                    [ngClass]="isDark
                      ? 'bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-white border-neutral-800'
                      : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-600 hover:text-neutral-950 border-neutral-200'"
                    aria-label="Cerrar menú">
              <span class="material-symbols-rounded text-[18px]">close</span>
            </button>
          </div>
        </div>

        <div class="px-4 py-3.5 space-y-4 overflow-y-auto">

          <!-- Featured Inicio Card (Matches Desktop Sidebar Hierarchy) -->
          <button (click)="setTab('dashboard'); isMobileDrawerOpen = false;"
                  class="w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer text-left"
                  [ngClass]="activeTab === 'dashboard'
                    ? (isDark ? 'bg-white text-[#09090b] border-white shadow-[0_10px_28px_rgba(255,255,255,0.12)]' : 'bg-[#09090b] text-white border-[#09090b] shadow-[0_10px_24px_rgba(0,0,0,0.18)]')
                    : (isDark ? 'bg-neutral-900/75 border-neutral-800 text-white active:bg-neutral-800' : 'bg-neutral-50 border-neutral-200 text-neutral-900 active:bg-neutral-100')">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors"
                   [ngClass]="activeTab === 'dashboard'
                     ? (isDark ? 'bg-[#09090b] text-white border-[#09090b]' : 'bg-white text-[#09090b] border-white')
                     : (isDark ? 'bg-neutral-950 border-neutral-800 text-neutral-200' : 'bg-white border-neutral-200 text-neutral-800')">
                <span class="material-symbols-rounded text-[20px]">home</span>
              </div>
              <div class="min-w-0">
                <p class="text-[13px] font-headline font-extrabold m-0 leading-tight tracking-tight">Inicio</p>
                <p class="text-[10.5px] m-0 mt-0.5 opacity-65 truncate font-medium">Panel principal</p>
              </div>
            </div>
            <span *ngIf="activeTab !== 'dashboard'" class="material-symbols-rounded text-[17px] opacity-60 shrink-0">arrow_forward</span>
          </button>

          <!-- Section 1: Navegación -->
          <div class="space-y-2">
            <div class="flex items-center gap-2 px-1">
              <span class="text-[10px] font-headline font-bold uppercase tracking-[0.14em]"
                    [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-500'">
                Navegación
              </span>
              <span class="h-px flex-1" [ngClass]="isDark ? 'bg-neutral-800/80' : 'bg-neutral-200/80'"></span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <!-- Finanzas -->
              <button (click)="setTab('finances'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'finances'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'finances'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">payments</span>
                </div>
                <span class="text-xs font-headline font-bold truncate">Finanzas</span>
              </button>

              <!-- Mensajes -->
              <button (click)="setTab('messages'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'messages'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'messages'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">mail</span>
                </div>
                <span class="text-xs font-headline font-bold truncate flex-1">Mensajes</span>
                <span *ngIf="unreadMessages > 0"
                      class="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold leading-none shrink-0"
                      [ngClass]="activeTab === 'messages'
                        ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                        : (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')">
                  {{ unreadMessages }}
                </span>
              </button>

              <!-- Usuarios -->
              <button (click)="setTab('users'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'users'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'users'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">group</span>
                </div>
                <span class="text-xs font-headline font-bold truncate">Usuarios</span>
              </button>

              <!-- Configuración -->
              <button (click)="setTab('config'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'config'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'config'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">settings</span>
                </div>
                <span class="text-xs font-headline font-bold truncate">Ajustes</span>
              </button>
            </div>
          </div>

          <!-- Section 2: Herramientas -->
          <div class="space-y-2">
            <div class="flex items-center gap-2 px-1">
              <span class="text-[10px] font-headline font-bold uppercase tracking-[0.14em]"
                    [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-500'">
                Herramientas
              </span>
              <span class="h-px flex-1" [ngClass]="isDark ? 'bg-neutral-800/80' : 'bg-neutral-200/80'"></span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <!-- RotBot IA -->
              <button (click)="setTab('rotbot'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'rotbot'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'rotbot'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">smart_toy</span>
                </div>
                <span class="text-xs font-headline font-bold truncate flex-1">RotBot IA</span>
                <span class="text-[8.5px] font-extrabold px-1.5 py-0.5 rounded font-mono border leading-none shrink-0"
                      [ngClass]="activeTab === 'rotbot'
                        ? (isDark ? 'bg-[#09090b]/10 border-[#09090b]/20 text-[#09090b]' : 'bg-white/15 border-white/25 text-white')
                        : (isDark ? 'bg-neutral-800 border-neutral-700 text-neutral-300' : 'bg-white border-neutral-200 text-neutral-600')">
                  IA
                </span>
              </button>

              <!-- Calendario -->
              <button (click)="setTab('itinerary'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'itinerary'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'itinerary'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">calendar_today</span>
                </div>
                <span class="text-xs font-headline font-bold truncate">Calendario</span>
              </button>

              <!-- Biblioteca -->
              <button (click)="setTab('library'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'library'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'library'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">menu_book</span>
                </div>
                <span class="text-xs font-headline font-bold truncate">Biblioteca</span>
              </button>

              <!-- Visor BD -->
              <button (click)="setTab('db-viewer'); isMobileDrawerOpen = false;"
                      class="p-3 rounded-2xl border flex items-center gap-2.5 text-left transition-all active:scale-95 cursor-pointer relative"
                      [ngClass]="activeTab === 'db-viewer'
                        ? (isDark ? 'bg-white text-[#09090b] border-white shadow-sm' : 'bg-[#09090b] text-white border-[#09090b] shadow-sm')
                        : (isDark ? 'bg-neutral-900/60 border-neutral-800/90 text-neutral-200 active:bg-neutral-800' : 'bg-neutral-50/90 border-neutral-200/80 text-neutral-800 active:bg-neutral-100')">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                     [ngClass]="activeTab === 'db-viewer'
                       ? (isDark ? 'bg-[#09090b] text-white' : 'bg-white text-[#09090b]')
                       : (isDark ? 'bg-neutral-800 text-neutral-300' : 'bg-white text-neutral-700 border border-neutral-200/70')">
                  <span class="material-symbols-rounded text-[18px]">database</span>
                </div>
                <span class="text-xs font-headline font-bold truncate">Visor BD</span>
              </button>
            </div>
          </div>

          <!-- User Profile Card & Logout (Minimalista Monocromático) -->
          <div class="px-3 py-2.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors"
               [ngClass]="isDark ? 'bg-neutral-950 border-neutral-800/80' : 'bg-neutral-50 border-neutral-200/80'">
            <div class="flex items-center gap-3 min-w-0 cursor-pointer flex-1" (click)="setTab('config'); isMobileDrawerOpen = false;">
              <div class="w-9 h-9 rounded-xl font-headline font-bold text-xs tracking-tight flex items-center justify-center shrink-0"
                   [ngClass]="isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white'">
                {{ getUserInitials() }}
              </div>
              <div class="min-w-0">
                <p class="text-xs font-headline font-bold truncate m-0 leading-tight tracking-tight"
                   [ngClass]="isDark ? 'text-white' : 'text-neutral-950'">
                  {{ getUserName() }}
                </p>
                <p class="text-[10.5px] m-0 mt-0.5 truncate font-medium"
                   [ngClass]="isDark ? 'text-neutral-500' : 'text-neutral-500'">
                  Administrador
                </p>
              </div>
            </div>

            <!-- Logout Button (Monochrome) -->
            <button (click)="logout(); isMobileDrawerOpen = false;"
                    class="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-headline font-semibold border transition-all active:scale-95 shrink-0 cursor-pointer"
                    [ngClass]="isDark
                      ? 'text-neutral-300 bg-transparent hover:bg-neutral-800 hover:text-white border-neutral-800'
                      : 'text-neutral-700 bg-white hover:bg-neutral-100 hover:text-black border-neutral-200'">
              <span class="material-symbols-rounded text-[15px]">logout</span>
              <span>Salir</span>
            </button>
          </div>

        </div>
      </div>

      <!-- ══════════════════════════════════════
           BARRA INFERIOR MÓVIL MONOCROMÁTICA (4 botones limpios: Inicio, Biblioteca, Rotbot IA, Menú)
      ══════════════════════════════════════ -->
      <nav class="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-2xl select-none transition-all duration-300 shadow-[0_-4px_25px_rgba(0,0,0,0.08)]"
           [class.hidden]="isNotesView || isMobileDrawerOpen"
           [ngClass]="[
             isDark ? 'bg-[#0a0a0a]/95 border-[#1e1e22] text-neutral-400' : 'bg-white/95 border-neutral-200/90 text-neutral-500'
           ]"
           style="padding-top: 6px; padding-bottom: max(10px, env(safe-area-inset-bottom, 10px));">
        <!-- Grid de 4 columnas equilibradas para móvil -->
        <div class="grid grid-cols-4 items-center w-full max-w-md mx-auto">

          <!-- Inicio -->
          <button (click)="setTab('dashboard')"
                  class="flex flex-col items-center justify-center py-1 min-w-0 w-full text-center transition-all duration-200 active:scale-90 cursor-pointer group select-none">
            <div class="w-11 h-[30px] rounded-full flex items-center justify-center transition-all duration-200 relative mx-auto"
                 [ngClass]="activeTab === 'dashboard'
                   ? (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')
                   : (isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900')">
              <svg class="w-5 h-5 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
              </svg>
            </div>
            <span class="block w-full text-center truncate text-[10.5px] tracking-tight mt-0.5"
                  [ngClass]="activeTab === 'dashboard' ? (isDark ? 'text-white font-bold' : 'text-neutral-950 font-bold') : (isDark ? 'text-neutral-400 font-medium' : 'text-neutral-500 font-medium')">Inicio</span>
          </button>

          <!-- Biblioteca -->
          <button (click)="setTab('library')"
                  class="flex flex-col items-center justify-center py-1 min-w-0 w-full text-center transition-all duration-200 active:scale-90 cursor-pointer group select-none">
            <div class="w-11 h-[30px] rounded-full flex items-center justify-center transition-all duration-200 relative mx-auto"
                 [ngClass]="activeTab === 'library'
                   ? (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')
                   : (isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900')">
              <svg class="w-5 h-5 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18c-2.305 0-4.408.867-6 2.292m0-14.25v14.25" />
              </svg>
            </div>
            <span class="block w-full text-center truncate text-[10.5px] tracking-tight mt-0.5"
                  [ngClass]="activeTab === 'library' ? (isDark ? 'text-white font-bold' : 'text-neutral-950 font-bold') : (isDark ? 'text-neutral-400 font-medium' : 'text-neutral-500 font-medium')">Biblioteca</span>
          </button>

          <!-- Rotbot IA -->
          <button (click)="setTab('rotbot')"
                  class="flex flex-col items-center justify-center py-1 min-w-0 w-full text-center transition-all duration-200 active:scale-90 cursor-pointer group select-none">
            <div class="w-11 h-[30px] rounded-full flex items-center justify-center transition-all duration-200 relative mx-auto"
                 [ngClass]="activeTab === 'rotbot'
                   ? (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')
                   : (isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900')">
              <svg class="w-5 h-5 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2zM9 10h.01M15 10h.01" />
              </svg>
            </div>
            <span class="block w-full text-center truncate text-[10.5px] tracking-tight mt-0.5"
                  [ngClass]="activeTab === 'rotbot' ? (isDark ? 'text-white font-bold' : 'text-neutral-950 font-bold') : (isDark ? 'text-neutral-400 font-medium' : 'text-neutral-500 font-medium')">Rotbot IA</span>
          </button>

          <!-- Menú -->
          <button (click)="isMobileDrawerOpen = !isMobileDrawerOpen"
                  class="flex flex-col items-center justify-center py-1 min-w-0 w-full text-center transition-all duration-200 active:scale-90 cursor-pointer group select-none">
            <div class="w-11 h-[30px] rounded-full flex items-center justify-center transition-all duration-200 relative mx-auto"
                 [ngClass]="isMobileDrawerOpen
                   ? (isDark ? 'bg-white text-[#09090b]' : 'bg-[#09090b] text-white')
                   : (isDark ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900')">
              <svg class="w-5 h-5 transition-transform duration-200" [class.rotate-90]="isMobileDrawerOpen" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </div>
            <span class="block w-full text-center truncate text-[10.5px] tracking-tight mt-0.5"
                  [ngClass]="isMobileDrawerOpen ? (isDark ? 'text-white font-bold' : 'text-neutral-950 font-bold') : (isDark ? 'text-neutral-400 font-medium' : 'text-neutral-500 font-medium')">Menú</span>
          </button>

        </div>
      </nav>

    </div>
  `,
  styles: [`
    @keyframes adminFadeIn {
      0% { opacity: 0; }
      100% { opacity: 1; }
    }

    .dash-shell { 
      font-family: var(--font-family, 'Inter Tight', sans-serif); 
      animation: adminFadeIn 0.3s ease-out forwards;
    }

    /* Hide sidebar scrollbar */
    .sidebar-nav { scrollbar-width: none; }
    .sidebar-nav::-webkit-scrollbar { display: none; }

    @keyframes sheetSlideUp {
      from { transform: translateY(100%); opacity: 0; }
      to { transform: translateY(0); opacity: 1; }
    }
    .sheet-enter {
      animation: sheetSlideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    .mobile-dashboard-sheet {
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
    }

    @keyframes backdropFade {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    .backdrop-enter {
      animation: backdropFade 0.2s ease-out forwards;
    }
  `]
})
export class AdminComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messagesService = inject(MessagesService);
  private authService = inject(AuthService);
  private commandCenterService = inject(CommandCenterService);
  private sessionTimer = inject(SessionTimerService);
  private cdr = inject(ChangeDetectorRef);
  private sessionSub: Subscription | null = null;
  private queryParamSub: Subscription | null = null;

  activeTab = 'dashboard';
  currentTheme = 'light';
  isSidebarCollapsed = false;
  isMobileDrawerOpen = false;
  unreadMessages = 0;
  pendingLeads = 0;
  isNotesView = false;
  private previousSidebarState: boolean | null = null;

  rotbotMode: RotbotMode = 'charla';
  rotbotMuted = false;

  tabs: Tab[] = [
    { id: 'dashboard',         name: 'Inicio',        icon: 'dashboard' },
    { id: 'finances',          name: 'Finanzas',      icon: 'payments' },
    { id: 'messages',          name: 'Mensajes',      icon: 'mail' },
    { id: 'users',             name: 'Usuarios',      icon: 'group' },
    { id: 'config',            name: 'Configuración', icon: 'settings' },
    { id: 'rotbot',            name: 'Rotbot IA',     icon: 'smart_toy',       section: 'herramientas' },
    { id: 'itinerary',         name: 'Calendario',    icon: 'calendar_today',  section: 'herramientas' },
    { id: 'library',           name: 'Biblioteca',    icon: 'menu_book',       section: 'herramientas' },
    { id: 'db-viewer',         name: 'Visor BD',      icon: 'database',        section: 'herramientas' },
  ];

  getUserName(): string {
    const user = this.authService.currentUser();
    return user?.nombre || 'Santiago';
  }

  getUserInitials(): string {
    const name = this.getUserName().trim();
    if (!name) return 'SA';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  get isDark() { return this.currentTheme === 'dark'; }


  ngOnInit() {
    // Si la sesión ya expiró, expulsar inmediatamente a login sin intentar cargar widgets
    if (!this.authService.hasValidToken()) {
      this.authService.handleSessionExpiration();
      return;
    }

    this.sessionSub = this.sessionTimer.sessionExpired$.subscribe(() => {
      this.authService.handleSessionExpiration();
    });

    const saved = localStorage.getItem('portalink_admin_theme');
    // Siempre modo claro por defecto al iniciar sesión / ingresar, a menos que el usuario guarde 'dark'
    if (saved === 'dark') {
      this.currentTheme = 'dark';
    } else {
      this.currentTheme = 'light';
      localStorage.setItem('portalink_admin_theme', 'light');
    }

    // Restaurar tab activo: prioridad al query param ?tab=..., luego a localStorage, o 'dashboard' por defecto
    const rawQueryTab = this.route.snapshot.queryParamMap.get('tab')
      || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null);
    const queryTab = this.normalizeTab(rawQueryTab);
    const savedTab = this.normalizeTab(typeof localStorage !== 'undefined' ? localStorage.getItem('portalink_admin_tab') : null);
    const initialTab = queryTab || savedTab || 'dashboard';

    this.activeTab = initialTab;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('portalink_admin_tab', initialTab);
    }

    if (rawQueryTab !== initialTab && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.pathname = '/admin';
      url.searchParams.set('tab', initialTab);
      window.history.replaceState(window.history.state, '', url.pathname + url.search);
    }

    // Sincronizar si cambia el parámetro de URL (ej. botones atrás / adelante del navegador)
    this.queryParamSub = this.route.queryParamMap.subscribe(params => {
      const tabFromUrl = this.normalizeTab(params.get('tab'));
      if (tabFromUrl && tabFromUrl !== this.activeTab) {
        this.setTab(tabFromUrl, false);
      }
    });

    this.applyAdminTheme();
    try {
      this.refreshBadges();
    } catch (e) {
      console.warn('[Admin] Error refreshing badges on init:', e);
    }
  }

  normalizeTab(tabId: string | null | undefined): string | null {
    if (!tabId) return null;
    let id = tabId.toLowerCase().trim();
    if (id === 'leads') id = 'messages';
    if (id === 'stats' || id === 'reports' || id === 'analytics' || id === 'financial-control') id = 'finances';
    return this.tabs.some(t => t.id === id) ? id : null;
  }

  applyAdminTheme() {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.remove('theme-dark', 'theme-light', 'theme-red');
      root.classList.add(`theme-${this.currentTheme}`);
    }
  }

  handleToggleSidebar() {
    if (window.innerWidth < 768) {
      this.isMobileDrawerOpen = !this.isMobileDrawerOpen;
    } else {
      this.isSidebarCollapsed = !this.isSidebarCollapsed;
      if (!this.isNotesView) {
        this.previousSidebarState = null;
      }
    }
  }

  get isMobileScreen(): boolean {
    return typeof window !== 'undefined' && window.innerWidth < 768;
  }

  onNotesViewChange(inNotes: boolean) {
    this.isNotesView = inNotes;
    if (inNotes) {
      if (this.previousSidebarState === null) {
        this.previousSidebarState = this.isSidebarCollapsed;
      }
      this.isSidebarCollapsed = true;
    } else {
      if (this.previousSidebarState !== null) {
        this.isSidebarCollapsed = this.previousSidebarState;
        this.previousSidebarState = null;
      }
    }
    try {
      this.cdr.markForCheck();
    } catch {}
  }

  reloadDashboard() {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('portalink_admin_tab', 'dashboard');
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/admin?tab=dashboard';
    }
  }

  setTab(id: string, updateUrl: boolean = true) {
    if (id === 'leads') id = 'messages';
    if (id === 'stats' || id === 'reports' || id === 'analytics' || id === 'financial-control') id = 'finances';
    if (this.activeTab === id) return;
    
    if (this.activeTab === 'library' && id !== 'library' && this.previousSidebarState !== null) {
      this.isSidebarCollapsed = this.previousSidebarState;
      this.previousSidebarState = null;
      this.isNotesView = false;
    }

    this.activeTab = id;
    this.isMobileDrawerOpen = false;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('portalink_admin_tab', id);
    }

    if (updateUrl) {
      try {
        this.router.navigate(['/admin'], {
          queryParams: { tab: id },
          queryParamsHandling: 'merge',
          replaceUrl: true
        });
      } catch {}
    }

    try {
      const tabObj = this.tabs.find(t => t.id === id);
      const tabName = tabObj ? tabObj.name : id;
      let prompt = `Ver ${tabName}`;
      if (id === 'finances') prompt = 'Reporte de finanzas y pagos';
      else if (id === 'library') prompt = 'Cuadernos y apuntes de biblioteca';
      else if (id === 'itinerary') prompt = 'Agenda y tareas de hoy';
      else if (id === 'messages') prompt = 'Mensajes de contacto';
      else if (id === 'db-viewer') prompt = 'Visor de base de datos y esquemas ERD';

      this.commandCenterService.logActivity(id, `Accedió a ${tabName}`, 'tab_view', null, prompt).subscribe({ error: () => {} });
    } catch {}
    
    try {
      this.cdr.markForCheck();
    } catch {}

    setTimeout(() => {
      const mainEl = document.querySelector('main');
      if (mainEl) {
        mainEl.scrollTo({ top: 0, behavior: 'auto' });
      }
    }, 0);
  }

  toggleTheme() {
    this.currentTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('portalink_admin_theme', this.currentTheme);
    this.applyAdminTheme();
  }

  ngOnDestroy() {
    this.sessionSub?.unsubscribe();
    this.queryParamSub?.unsubscribe();
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.remove('theme-dark', 'theme-red');
      root.classList.add('theme-light');
    }
  }

  refreshBadges() {
    // Leads is still local for now
    try {
      const leads = JSON.parse(localStorage.getItem('portalink_admin_leads') || '[]');
      this.pendingLeads = leads.filter((l: any) => l.status === 'Pendiente').length;
    } catch { }

    // Fetch real unread messages from backend
    this.messagesService.getMessages().subscribe({
      next: (msgs) => {
        this.unreadMessages = msgs.filter(m => m.status === 'unread').length;
      },
      error: () => {}
    });
  }

  logout() {
    localStorage.removeItem('portalink_admin_tab');
    this.authService.logout();
  }

  getNavClass(tabId: string): string {
    const isActive = this.activeTab === tabId;
    if (this.isDark) {
      return isActive
        ? 'bg-white text-black font-headline font-semibold shadow-sm rounded-xl'
        : 'text-neutral-400 font-headline font-medium hover:text-white hover:bg-white/10 rounded-xl transition-all duration-200';
    } else {
      return isActive
        ? 'bg-[#09090b] text-white font-headline font-semibold shadow-sm rounded-xl'
        : 'text-neutral-600 font-headline font-medium hover:text-neutral-900 hover:bg-neutral-100 rounded-xl transition-all duration-200';
    }
  }
}
