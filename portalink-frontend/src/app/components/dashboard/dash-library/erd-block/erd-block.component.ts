import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ERD_GRID_SIZE,
  ERD_HEADER_HEIGHT,
  ERD_ROW_HEIGHT,
  ErdCardinality,
  ErdColumn,
  ErdDiagram,
  ErdPoint,
  ErdRelation,
  ErdRelationGeometry,
  ErdTable,
  ErdTone,
  cloneErdDiagram,
  computeErdRelationGeometry,
  createDefaultErdDiagram,
  erdToSqlDdl,
  getErdTableHeight,
  parseSqlDdlToErd,
  snapErdGrid
} from '../erd.utils';

interface ErdPreset {
  key: string;
  label: string;
  hint: string;
  name: string;
  tone: ErdTone;
  columns: Omit<ErdColumn, 'id'>[];
}

interface ToneStyle {
  headerLight: string;
  strokeLight: string;
  accentLight: string;
  headerDark: string;
  strokeDark: string;
  accentDark: string;
  swatch: string;
}

const MAX_HISTORY = 25;
let erdClipboardTable: ErdTable | null = null;
let erdPasteStep = 0;

const ERD_TONES: Record<ErdTone, ToneStyle> = {
  neutral: {
    headerLight: '#f4f4f5',
    strokeLight: '#d4d4d8',
    accentLight: '#18181b',
    headerDark: '#1c1c21',
    strokeDark: '#32323a',
    accentDark: '#f4f4f5',
    swatch: '#71717a'
  },
  blue: {
    headerLight: '#eff6ff',
    strokeLight: '#93c5fd',
    accentLight: '#1d4ed8',
    headerDark: '#132038',
    strokeDark: '#2563eb',
    accentDark: '#60a5fa',
    swatch: '#3b82f6'
  },
  emerald: {
    headerLight: '#ecfdf5',
    strokeLight: '#86efac',
    accentLight: '#047857',
    headerDark: '#0f241c',
    strokeDark: '#059669',
    accentDark: '#34d399',
    swatch: '#10b981'
  },
  amber: {
    headerLight: '#fffbeb',
    strokeLight: '#fcd34d',
    accentLight: '#b45309',
    headerDark: '#261f10',
    strokeDark: '#d97706',
    accentDark: '#fbbf24',
    swatch: '#f59e0b'
  },
  violet: {
    headerLight: '#f5f3ff',
    strokeLight: '#c4b5fd',
    accentLight: '#6d28d9',
    headerDark: '#1d1630',
    strokeDark: '#7c3aed',
    accentDark: '#a78bfa',
    swatch: '#8b5cf6'
  },
  rose: {
    headerLight: '#fff1f2',
    strokeLight: '#fda4af',
    accentLight: '#be123c',
    headerDark: '#29141b',
    strokeDark: '#e11d48',
    accentDark: '#fb7185',
    swatch: '#f43f5e'
  }
};

@Component({
  selector: 'app-erd-block',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #shellEl
      [ngClass]="isFullscreen ? 'fixed inset-0 z-[99999] p-3 sm:p-5 bg-black/55 backdrop-blur-xs flex' : 'relative w-full'"
      (pointerdown)="isCanvasActive = true"
      (click)="$event.stopPropagation()">

      <div
        class="erd-shell border transition-all duration-200 select-none overflow-hidden flex flex-col w-full"
        [ngClass]="[
          isFullscreen ? 'h-full rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.35)]' : 'rounded-2xl',
          theme === 'dark'
            ? 'bg-[#0c0c0e] border-white/[0.12] text-neutral-100'
            : 'bg-white border-neutral-200/90 text-neutral-900 shadow-xs'
        ]">

        <!-- ═══════════════ BARRA SUPERIOR ═══════════════ -->
        <div
          class="border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
          [ngClass]="[
            isFullscreen ? 'px-4 sm:px-5 py-2.5' : 'px-3 py-2',
            theme === 'dark' ? 'bg-[#111114] border-white/[0.08]' : 'bg-neutral-50/90 border-neutral-200/80'
          ]">

          <div class="flex items-center gap-2 min-w-0">
            <span
              class="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
              [ngClass]="theme === 'dark' ? 'bg-white/[0.05] border-white/[0.1] text-white' : 'bg-white border-neutral-200 text-neutral-800'">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
                <ellipse cx="12" cy="6" rx="7" ry="3" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
              </svg>
            </span>
            <input
              type="text"
              [ngModel]="model.title"
              (ngModelChange)="onTitleChange($event)"
              placeholder="Modelo Relacional"
              class="bg-transparent border-0 outline-none text-xs sm:text-[13px] font-headline font-bold tracking-tight w-40 sm:w-52 truncate focus:ring-0"
              [ngClass]="theme === 'dark' ? 'text-white placeholder:text-neutral-500' : 'text-neutral-950 placeholder:text-neutral-400'" />
            <span
              class="hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-md border"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] text-neutral-400' : 'border-neutral-200 text-neutral-500'">
              {{ model.tables.length }}t · {{ model.relations.length }}r
            </span>
            <span
              *ngIf="feedback"
              class="inline-flex text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border"
              [ngClass]="theme === 'dark' ? 'border-white/[0.18] bg-white/[0.08] text-white' : 'border-neutral-300 bg-neutral-900 text-white'">
              {{ feedback }}
            </span>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <button type="button" (click)="openSqlModal('import')" title="Importar desde CREATE TABLE"
              class="h-7 px-2 rounded-lg border text-[10.5px] font-mono font-semibold cursor-pointer transition-colors"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              Importar SQL
            </button>
            <button type="button" (click)="openSqlModal('export')" title="Generar CREATE TABLE DDL"
              class="h-7 px-2 rounded-lg border text-[10.5px] font-mono font-semibold cursor-pointer transition-colors"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              SQL DDL
            </button>

            <div class="w-px h-4 mx-0.5" [ngClass]="theme === 'dark' ? 'bg-white/[0.1]' : 'bg-neutral-200'"></div>

            <button type="button" (click)="undo()" [disabled]="undoStack.length === 0" title="Deshacer (Ctrl+Z)"
              class="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" /></svg>
            </button>
            <button type="button" (click)="redo()" [disabled]="redoStack.length === 0" title="Rehacer (Ctrl+Y)"
              class="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 15l6-6m0 0l-6-6m6 6H9a6 6 0 000 12h3" /></svg>
            </button>

            <div class="w-px h-4 mx-0.5" [ngClass]="theme === 'dark' ? 'bg-white/[0.1]' : 'bg-neutral-200'"></div>

            <button type="button" (click)="adjustZoom(-0.15)" title="Alejar"
              class="h-7 w-7 rounded-lg border flex items-center justify-center text-xs font-bold cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">−</button>
            <button type="button" (click)="fitToView()" title="Ajustar vista"
              class="h-7 px-2 rounded-lg border text-[10.5px] font-mono font-semibold tabular-nums cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              {{ Math.round(model.viewport.zoom * 100) }}%
            </button>
            <button type="button" (click)="adjustZoom(0.15)" title="Acercar"
              class="h-7 w-7 rounded-lg border flex items-center justify-center text-xs font-bold cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">+</button>

            <button type="button" (click)="exportSvg()" title="Descargar SVG"
              class="h-7 px-2 rounded-lg border inline-flex items-center gap-1 text-[10.5px] font-headline font-semibold cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
              <span class="hidden md:inline">SVG</span>
            </button>

            <button type="button" (click)="toggleFullscreen()" [title]="isFullscreen ? 'Salir de pantalla completa' : 'Expandir pizarra'"
              class="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              <svg *ngIf="!isFullscreen" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
              <svg *ngIf="isFullscreen" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" /></svg>
            </button>
          </div>
        </div>

        <!-- ═══════════════ BARRA HORIZONTAL INLINE ═══════════════ -->
        <div
          *ngIf="!isFullscreen"
          class="px-3 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0"
          [ngClass]="theme === 'dark' ? 'bg-[#0e0e11] border-white/[0.06]' : 'bg-white border-neutral-100'">
          <span class="text-[10px] font-mono uppercase tracking-wider opacity-50 shrink-0 mr-0.5">Tablas:</span>
          <button
            *ngFor="let preset of presets"
            type="button"
            (click)="addPresetTable(preset)"
            class="h-7 px-2.5 rounded-lg border text-[11px] font-headline font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all active:scale-95"
            [ngClass]="theme === 'dark'
              ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.09] text-neutral-200'
              : 'border-neutral-200/90 bg-neutral-50/80 hover:bg-neutral-100 text-neutral-800'">
            <span>+ {{ preset.label }}</span>
          </button>
        </div>

        <!-- ═══════════════ CUERPO PRINCIPAL ═══════════════ -->
        <div class="flex flex-1 min-h-0 overflow-hidden">

          <!-- PANEL IZQUIERDO NEGRO (SOLO PANTALLA COMPLETA) -->
          <aside
            *ngIf="isFullscreen"
            class="w-56 sm:w-64 border-r border-white/[0.1] p-4 flex flex-col gap-3 overflow-y-auto shrink-0 force-white"
            style="background-color: #0a0a0a; color: #ffffff !important;">

            <div class="pb-2 border-b border-white/[0.1]">
              <p class="text-[10px] font-mono uppercase tracking-[0.16em] m-0" style="color: #a1a1aa !important;">
                Tablas y Plantillas
              </p>
            </div>

            <div class="space-y-1.5">
              <button
                *ngFor="let preset of presets"
                type="button"
                (click)="addPresetTable(preset)"
                class="w-full px-2.5 py-2 rounded-xl border border-white/[0.1] hover:bg-[#1e1e24] hover:border-white/[0.24] text-left flex items-center justify-between gap-2 cursor-pointer transition-all active:scale-[0.98]"
                style="background-color: #141418; color: #ffffff !important;">
                <div class="min-w-0">
                  <div class="text-xs font-headline font-semibold truncate" style="color: #ffffff !important;">{{ preset.label }}</div>
                  <div class="text-[10px] font-mono truncate" style="color: #a1a1aa !important;">{{ preset.hint }}</div>
                </div>
                <span class="w-5 h-5 rounded-md border border-white/[0.16] bg-white/[0.05] flex items-center justify-center text-xs font-bold shrink-0" style="color: #f4f4f5 !important;">+</span>
              </button>
            </div>

            <div class="pt-3 border-t border-white/[0.1] space-y-1.5">
              <p class="text-[10px] font-mono uppercase tracking-[0.14em] m-0 mb-1.5" style="color: #a1a1aa !important;">
                SQL DDL
              </p>
              <button type="button" (click)="openSqlModal('import')"
                class="w-full h-8 px-2.5 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
                style="background-color: #141418; color: #ffffff !important;">
                <span style="color: #ffffff !important;">Importar CREATE TABLE</span>
                <span class="text-[10px] font-mono" style="color: #a1a1aa !important;">SQL</span>
              </button>
              <button type="button" (click)="openSqlModal('export')"
                class="w-full h-8 px-2.5 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
                style="background-color: #141418; color: #ffffff !important;">
                <span style="color: #ffffff !important;">Generar SQL DDL</span>
                <span class="text-[10px] font-mono" style="color: #a1a1aa !important;">&lt;/&gt;</span>
              </button>
            </div>
          </aside>

          <!-- LIENZO SVG -->
          <div
            #canvasWrap
            class="relative flex-1 min-w-0 overflow-hidden touch-none"
            [ngClass]="[
              isFullscreen ? 'h-full' : 'h-[400px] sm:h-[460px]',
              isPanning ? 'cursor-grabbing' : (connectingFrom ? 'cursor-crosshair' : 'cursor-default')
            ]"
            [style.backgroundColor]="canvasTheme === 'dark' ? '#09090b' : '#ffffff'"
            (pointerdown)="onCanvasPointerDown($event)"
            (dblclick)="onCanvasDoubleClick($event)"
            (wheel)="onCanvasWheel($event)">

            <svg #svgCanvas class="w-full h-full block" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern
                  [id]="gridPatternId"
                  [attr.width]="gridSize * model.viewport.zoom"
                  [attr.height]="gridSize * model.viewport.zoom"
                  patternUnits="userSpaceOnUse"
                  [attr.x]="model.viewport.x"
                  [attr.y]="model.viewport.y">
                  <circle
                    cx="1.5"
                    cy="1.5"
                    r="1"
                    [attr.fill]="canvasTheme === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.14)'" />
                </pattern>
              </defs>

              <rect width="100%" height="100%" [attr.fill]="'url(#' + gridPatternId + ')'" />

              <g [attr.transform]="'translate(' + model.viewport.x + ',' + model.viewport.y + ') scale(' + model.viewport.zoom + ')'">

                <!-- RELACIONES CON NOTACIÓN CROW'S FOOT -->
                <g *ngFor="let rel of model.relations; trackBy: trackById">
                  <ng-container *ngIf="getRelationGeometry(rel) as geom">
                    <path
                      [attr.d]="geom.path"
                      fill="none"
                      stroke="transparent"
                      stroke-width="16"
                      class="cursor-pointer"
                      (pointerdown)="selectRelation(rel.id, $event)" />

                    <path
                      [attr.d]="geom.path"
                      fill="none"
                      [attr.stroke]="selectedRelationId === rel.id ? (canvasTheme === 'dark' ? '#ffffff' : '#09090b') : (canvasTheme === 'dark' ? '#a1a1aa' : '#52525b')"
                      [attr.stroke-width]="selectedRelationId === rel.id ? 2.4 : 1.7"
                      [attr.stroke-dasharray]="rel.identifying === false ? '6 4' : null"
                      class="pointer-events-none" />

                    <!-- Marcas Crow's Foot en origen y destino -->
                    <path
                      *ngFor="let m of geom.startMarks"
                      [attr.d]="m"
                      fill="none"
                      [attr.stroke]="selectedRelationId === rel.id ? (canvasTheme === 'dark' ? '#ffffff' : '#09090b') : (canvasTheme === 'dark' ? '#a1a1aa' : '#52525b')"
                      [attr.stroke-width]="selectedRelationId === rel.id ? 2.2 : 1.7"
                      stroke-linecap="round"
                      class="pointer-events-none" />
                    <path
                      *ngFor="let m of geom.endMarks"
                      [attr.d]="m"
                      fill="none"
                      [attr.stroke]="selectedRelationId === rel.id ? (canvasTheme === 'dark' ? '#ffffff' : '#09090b') : (canvasTheme === 'dark' ? '#a1a1aa' : '#52525b')"
                      [attr.stroke-width]="selectedRelationId === rel.id ? 2.2 : 1.7"
                      stroke-linecap="round"
                      class="pointer-events-none" />

                    <!-- Pill de cardinalidad + etiqueta -->
                    <g (pointerdown)="selectRelation(rel.id, $event)" class="cursor-pointer">
                      <rect
                        [attr.x]="geom.labelX - Math.max(24, getRelationBadge(rel).length * 3.8 + 10)"
                        [attr.y]="geom.labelY - 10"
                        [attr.width]="Math.max(48, getRelationBadge(rel).length * 7.6 + 20)"
                        height="20"
                        rx="7"
                        [attr.fill]="canvasTheme === 'dark' ? '#141418' : '#ffffff'"
                        [attr.stroke]="selectedRelationId === rel.id ? (canvasTheme === 'dark' ? '#ffffff' : '#09090b') : (canvasTheme === 'dark' ? '#2e2e35' : '#d4d4d8')"
                        stroke-width="1.2" />
                      <text
                        [attr.x]="geom.labelX"
                        [attr.y]="geom.labelY + 3.5"
                        text-anchor="middle"
                        font-size="10"
                        font-weight="700"
                        font-family="ui-monospace, monospace"
                        [attr.fill]="canvasTheme === 'dark' ? '#f4f4f5' : '#18181b'">
                        {{ getRelationBadge(rel) }}
                      </text>
                    </g>
                  </ng-container>
                </g>

                <!-- Conexión temporal arrastrándose -->
                <path
                  *ngIf="connectingFrom && connectingCursor"
                  [attr.d]="getTempConnectionPath()"
                  fill="none"
                  [attr.stroke]="canvasTheme === 'dark' ? '#ffffff' : '#09090b'"
                  stroke-width="1.8"
                  stroke-dasharray="5 4"
                  class="pointer-events-none" />

                <!-- TABLAS RELACIONALES -->
                <g *ngFor="let table of model.tables; trackBy: trackById"
                   (pointerdown)="onTablePointerDown(table, $event)"
                   (pointerup)="onTablePointerUp(table, $event)"
                   (mouseenter)="hoveredTableId = table.id"
                   (mouseleave)="hoveredTableId = hoveredTableId === table.id ? null : hoveredTableId"
                   class="cursor-move">

                  <!-- Cuerpo de tabla -->
                  <rect
                    [attr.x]="table.x"
                    [attr.y]="table.y"
                    [attr.width]="table.w"
                    [attr.height]="getTableHeight(table)"
                    rx="12"
                    [attr.fill]="canvasTheme === 'dark' ? '#131317' : '#ffffff'"
                    [attr.stroke]="selectedTableId === table.id ? (canvasTheme === 'dark' ? '#ffffff' : '#09090b') : getTableStroke(table)"
                    [attr.stroke-width]="selectedTableId === table.id ? 2.2 : 1.5" />

                  <!-- Cabecera de tabla -->
                  <path
                    [attr.d]="getHeaderPath(table)"
                    [attr.fill]="getTableHeaderFill(table)" />
                  <line
                    [attr.x1]="table.x"
                    [attr.y1]="table.y + headerHeight"
                    [attr.x2]="table.x + table.w"
                    [attr.y2]="table.y + headerHeight"
                    [attr.stroke]="getTableStroke(table)"
                    stroke-width="1" />

                  <text
                    [attr.x]="table.x + 12"
                    [attr.y]="table.y + 24"
                    font-size="12.5"
                    font-weight="800"
                    font-family="ui-sans-serif, system-ui, sans-serif"
                    [attr.fill]="getTableAccent(table)"
                    class="pointer-events-none">
                    {{ truncate(table.schema ? table.schema + '.' + table.name : table.name, 26) }}
                  </text>

                  <!-- Filas de columnas -->
                  <g *ngFor="let col of table.columns; let cIdx = index; trackBy: trackById" class="pointer-events-none">
                    <line
                      *ngIf="cIdx > 0"
                      [attr.x1]="table.x + 8"
                      [attr.y1]="table.y + headerHeight + cIdx * rowHeight"
                      [attr.x2]="table.x + table.w - 8"
                      [attr.y2]="table.y + headerHeight + cIdx * rowHeight"
                      [attr.stroke]="canvasTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(24,24,27,0.07)'"
                      stroke-width="1" />

                    <!-- Badge PK / FK / UK -->
                    <text
                      *ngIf="col.pk || col.fk || col.unique"
                      [attr.x]="table.x + 12"
                      [attr.y]="table.y + headerHeight + cIdx * rowHeight + 18"
                      font-size="9"
                      font-weight="800"
                      font-family="ui-monospace, monospace"
                      [attr.fill]="col.pk ? '#d97706' : (col.fk ? '#7c3aed' : '#059669')">
                      {{ col.pk ? 'PK' : (col.fk ? 'FK' : 'UK') }}
                    </text>

                    <!-- Nombre de columna -->
                    <text
                      [attr.x]="table.x + (col.pk || col.fk || col.unique ? 34 : 12)"
                      [attr.y]="table.y + headerHeight + cIdx * rowHeight + 18"
                      font-size="11.5"
                      [attr.font-weight]="col.pk ? '700' : '500'"
                      font-family="ui-sans-serif, system-ui, sans-serif"
                      [attr.fill]="canvasTheme === 'dark' ? '#f4f4f5' : '#18181b'">
                      {{ truncate(col.name, 16) }}
                    </text>

                    <!-- Tipo de dato -->
                    <text
                      [attr.x]="table.x + table.w - 12"
                      [attr.y]="table.y + headerHeight + cIdx * rowHeight + 18"
                      text-anchor="end"
                      font-size="10"
                      font-family="ui-monospace, monospace"
                      [attr.fill]="canvasTheme === 'dark' ? '#a1a1aa' : '#71717a'">
                      {{ truncate(col.type + (col.nullable ? '?' : ''), 14) }}
                    </text>
                  </g>

                  <!-- Puertos magnéticos izquierdo y derecho para unir relaciones -->
                  <g *ngIf="selectedTableId === table.id || hoveredTableId === table.id || connectingFrom">
                    <circle
                      [attr.cx]="table.x"
                      [attr.cy]="table.y + getTableHeight(table) / 2"
                      r="5.5"
                      [attr.fill]="canvasTheme === 'dark' ? '#09090b' : '#ffffff'"
                      [attr.stroke]="canvasTheme === 'dark' ? '#ffffff' : '#09090b'"
                      stroke-width="1.8"
                      class="cursor-crosshair"
                      (pointerdown)="onPortPointerDown(table, 'left', $event)"
                      (pointerup)="onPortPointerUp(table, $event)" />
                    <circle
                      [attr.cx]="table.x + table.w"
                      [attr.cy]="table.y + getTableHeight(table) / 2"
                      r="5.5"
                      [attr.fill]="canvasTheme === 'dark' ? '#09090b' : '#ffffff'"
                      [attr.stroke]="canvasTheme === 'dark' ? '#ffffff' : '#09090b'"
                      stroke-width="1.8"
                      class="cursor-crosshair"
                      (pointerdown)="onPortPointerDown(table, 'right', $event)"
                      (pointerup)="onPortPointerUp(table, $event)" />
                  </g>
                </g>

              </g>
            </svg>
          </div>

          <!-- PANEL DERECHO NEGRO: EDITOR DE TABLA / COLUMNAS / RELACIÓN (SOLO PANTALLA COMPLETA) -->
          <aside
            *ngIf="isFullscreen"
            class="w-64 sm:w-[304px] border-l border-white/[0.1] p-4 flex flex-col justify-between gap-4 overflow-y-auto shrink-0 force-white"
            style="background-color: #0a0a0a; color: #ffffff !important;">

            <div class="space-y-3">
              <p class="text-[10px] font-mono uppercase tracking-[0.16em] pb-2 border-b border-white/[0.1] m-0" style="color: #a1a1aa !important;">
                {{ selectedTable ? 'Editor de Tabla' : (selectedRelation ? 'Propiedades de Relación' : 'Acciones Rápidas') }}
              </p>

              <!-- Editor de Tabla Seleccionada -->
              <ng-container *ngIf="selectedTable as table">
                <div class="space-y-3">
                  <div class="grid grid-cols-3 gap-1.5">
                    <div class="col-span-2">
                      <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Tabla</label>
                      <input type="text" [ngModel]="table.name" (ngModelChange)="updateSelectedTable({ name: $event })"
                        class="w-full h-8 px-2.5 rounded-lg border border-white/[0.14] text-xs font-semibold outline-none"
                        style="background-color: #141418 !important; color: #ffffff !important;" />
                    </div>
                    <div>
                      <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Esquema</label>
                      <input type="text" [ngModel]="table.schema || ''" (ngModelChange)="updateSelectedTable({ schema: $event })" placeholder="public"
                        class="w-full h-8 px-2 rounded-lg border border-white/[0.14] text-xs font-mono outline-none"
                        style="background-color: #141418 !important; color: #e4e4e7 !important;" />
                    </div>
                  </div>

                  <div>
                    <label class="block text-[10px] font-mono uppercase mb-1.5" style="color: #a1a1aa !important;">Tono</label>
                    <div class="flex items-center gap-2">
                      <button *ngFor="let t of tones" type="button" (click)="updateSelectedTable({ tone: t })"
                        class="w-5 h-5 rounded-full cursor-pointer transition-transform"
                        [class.scale-125]="(table.tone || 'neutral') === t"
                        [style.backgroundColor]="getToneSwatch(t)"
                        [style.outline]="(table.tone || 'neutral') === t ? '2px solid #ffffff' : 'none'"
                        style="outline-offset: 2px;"></button>
                    </div>
                  </div>

                  <!-- Columnas -->
                  <div class="space-y-1.5 pt-1 border-t border-white/[0.1]">
                    <div class="flex items-center justify-between">
                      <span class="text-[10px] font-mono uppercase" style="color: #a1a1aa !important;">Columnas ({{ table.columns.length }})</span>
                      <button type="button" (click)="addColumnToSelectedTable()"
                        class="px-2 py-0.5 rounded-md border border-white/[0.16] text-[10.5px] font-semibold cursor-pointer hover:bg-white/[0.1]"
                        style="background-color: #141418; color: #ffffff !important;">+ Columna</button>
                    </div>

                    <div class="space-y-2 max-h-[280px] overflow-y-auto pr-0.5">
                      <div *ngFor="let col of table.columns; trackBy: trackById"
                        class="p-2 rounded-xl border border-white/[0.1] space-y-1.5"
                        style="background-color: #141418;">
                        <div class="flex items-center gap-1">
                          <input type="text" [ngModel]="col.name" (ngModelChange)="updateColumn(col.id, { name: $event })"
                            placeholder="columna"
                            class="flex-1 min-w-0 h-7 px-2 rounded-md border border-white/[0.1] text-[11px] font-semibold outline-none"
                            style="background-color: #0e0e12 !important; color: #ffffff !important;" />
                          <input type="text" [ngModel]="col.type" (ngModelChange)="updateColumn(col.id, { type: $event })"
                            placeholder="VARCHAR"
                            class="w-24 h-7 px-1.5 rounded-md border border-white/[0.1] text-[10.5px] font-mono outline-none"
                            style="background-color: #0e0e12 !important; color: #d4d4d8 !important;" />
                          <button type="button" (click)="deleteColumn(col.id)" title="Eliminar columna"
                            class="w-6 h-7 rounded-md border border-white/[0.08] flex items-center justify-center text-xs cursor-pointer hover:bg-red-500/20"
                            style="color: #fca5a5 !important;">×</button>
                        </div>
                        <div class="flex items-center gap-1">
                          <button type="button" (click)="updateColumn(col.id, { pk: !col.pk })"
                            class="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border cursor-pointer"
                            [style.backgroundColor]="col.pk ? '#78350f' : '#18181d'"
                            [style.borderColor]="col.pk ? '#f59e0b' : 'rgba(255,255,255,0.12)'"
                            style="color: #ffffff !important;">PK</button>
                          <button type="button" (click)="updateColumn(col.id, { fk: !col.fk })"
                            class="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border cursor-pointer"
                            [style.backgroundColor]="col.fk ? '#4c1d95' : '#18181d'"
                            [style.borderColor]="col.fk ? '#8b5cf6' : 'rgba(255,255,255,0.12)'"
                            style="color: #ffffff !important;">FK</button>
                          <button type="button" (click)="updateColumn(col.id, { unique: !col.unique })"
                            class="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border cursor-pointer"
                            [style.backgroundColor]="col.unique ? '#064e3b' : '#18181d'"
                            [style.borderColor]="col.unique ? '#10b981' : 'rgba(255,255,255,0.12)'"
                            style="color: #ffffff !important;">UK</button>
                          <button type="button" (click)="updateColumn(col.id, { nullable: !col.nullable })"
                            class="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold border cursor-pointer"
                            [style.backgroundColor]="col.nullable ? '#27272a' : '#18181d'"
                            [style.borderColor]="col.nullable ? '#a1a1aa' : 'rgba(255,255,255,0.12)'"
                            style="color: #e4e4e7 !important;">NULL</button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="pt-2 grid grid-cols-2 gap-1.5">
                    <button type="button" (click)="copySelectedTable()"
                      class="h-8 px-2 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                      style="background-color: #141418; color: #ffffff !important;">Copiar</button>
                    <button type="button" (click)="duplicateSelectedTable()"
                      class="h-8 px-2 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                      style="background-color: #141418; color: #ffffff !important;">Duplicar</button>
                    <button type="button" (click)="deleteSelection()"
                      class="col-span-2 h-8 px-2 rounded-lg border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 text-[11px] font-semibold cursor-pointer"
                      style="color: #fca5a5 !important;">Eliminar tabla</button>
                  </div>
                </div>
              </ng-container>

              <!-- Editor de Relación Seleccionada -->
              <ng-container *ngIf="!selectedTable && selectedRelation as rel">
                <div class="space-y-3">
                  <div>
                    <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Cardinalidad</label>
                    <div class="grid grid-cols-4 gap-1">
                      <button *ngFor="let card of cardinalities" type="button" (click)="updateSelectedRelation({ cardinality: card })"
                        class="h-8 rounded-lg border text-xs font-mono font-bold cursor-pointer"
                        [style.backgroundColor]="rel.cardinality === card ? '#ffffff' : '#141418'"
                        [style.color]="rel.cardinality === card ? '#09090b' : '#ffffff'"
                        [style.borderColor]="rel.cardinality === card ? '#ffffff' : 'rgba(255,255,255,0.14)'">
                        {{ card }}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Etiqueta</label>
                    <input type="text" [ngModel]="rel.label || ''" (ngModelChange)="updateSelectedRelation({ label: $event })"
                      placeholder="tiene, pertenece a..."
                      class="w-full h-8 px-2.5 rounded-lg border border-white/[0.14] text-xs font-mono outline-none"
                      style="background-color: #141418 !important; color: #ffffff !important;" />
                  </div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" (click)="updateSelectedRelation({ identifying: rel.identifying === false })"
                      class="h-8 px-2 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                      style="background-color: #141418; color: #ffffff !important;">
                      {{ rel.identifying === false ? 'Guiones' : 'Sólida' }}
                    </button>
                    <button type="button" (click)="reverseSelectedRelation()"
                      class="h-8 px-2 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                      style="background-color: #141418; color: #ffffff !important;">Invertir</button>
                    <button type="button" (click)="deleteSelection()"
                      class="col-span-2 h-8 px-2 rounded-lg border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 text-[11px] font-semibold cursor-pointer"
                      style="color: #fca5a5 !important;">Eliminar relación</button>
                  </div>
                </div>
              </ng-container>

              <!-- Sin selección -->
              <ng-container *ngIf="!selectedTable && !selectedRelation">
                <div class="space-y-1.5">
                  <button type="button" (click)="pasteCopiedTable()" [disabled]="!hasClipboard"
                    class="w-full h-8 px-2.5 rounded-lg border border-white/[0.1] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer disabled:opacity-35"
                    style="background-color: #141418; color: #ffffff !important;">
                    <span style="color: #ffffff !important;">Pegar tabla</span><kbd class="text-[9.5px] font-mono" style="color: #a1a1aa !important;">Ctrl+V</kbd>
                  </button>
                  <button type="button" (click)="fitToView()"
                    class="w-full h-8 px-2.5 rounded-lg border border-white/[0.1] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
                    style="background-color: #141418; color: #ffffff !important;">
                    <span style="color: #ffffff !important;">Centrar modelo</span><span class="text-[10px] font-mono" style="color: #a1a1aa !important;">Fit</span>
                  </button>
                  <button type="button" (click)="exportSvg()"
                    class="w-full h-8 px-2.5 rounded-lg border border-white/[0.1] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
                    style="background-color: #141418; color: #ffffff !important;">
                    <span style="color: #ffffff !important;">Exportar vector</span><span class="text-[10px] font-mono" style="color: #a1a1aa !important;">.SVG</span>
                  </button>
                </div>
              </ng-container>
            </div>

            <div class="pt-3 border-t border-white/[0.1] space-y-1 text-[10.5px] font-mono" style="color: #a1a1aa !important;">
              <div class="flex justify-between"><span>Copiar / Pegar</span><span style="color: #f4f4f5 !important;">Ctrl+C / V</span></div>
              <div class="flex justify-between"><span>Deshacer / Rehacer</span><span style="color: #f4f4f5 !important;">Ctrl+Z / Y</span></div>
              <div class="flex justify-between"><span>Eliminar</span><span style="color: #f4f4f5 !important;">Supr</span></div>
              <div class="flex justify-between"><span>Salir pantalla comp.</span><span style="color: #f4f4f5 !important;">Esc</span></div>
            </div>
          </aside>
        </div>

        <!-- ═══════════════ BARRA INFERIOR INLINE ═══════════════ -->
        <div
          *ngIf="!isFullscreen"
          class="px-3 py-2 border-t min-h-[44px] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
          [ngClass]="theme === 'dark' ? 'bg-[#111114] border-white/[0.08]' : 'bg-neutral-50/90 border-neutral-200/80'">
          <ng-container *ngIf="selectedTable as table; else inlineRelOrHint">
            <div class="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <input type="text" [ngModel]="table.name" (ngModelChange)="updateSelectedTable({ name: $event })"
                class="h-7 px-2.5 rounded-lg border text-xs font-semibold outline-none w-36"
                [ngClass]="theme === 'dark' ? 'bg-[#18181c] border-white/[0.12] text-white' : 'bg-white border-neutral-200 text-neutral-900'" />
              <button type="button" (click)="addColumnToSelectedTable()"
                class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.12] bg-white/[0.05] text-white' : 'border-neutral-200 bg-white text-neutral-800'">
                + Columna
              </button>
              <button type="button" (click)="toggleFullscreen()"
                class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.12] bg-white/[0.05] text-white' : 'border-neutral-200 bg-white text-neutral-800'">
                Editar columnas
              </button>
            </div>
            <button type="button" (click)="deleteSelection()"
              class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-red-200 bg-red-50 text-red-700'">
              Eliminar
            </button>
          </ng-container>

          <ng-template #inlineRelOrHint>
            <ng-container *ngIf="selectedRelation as rel; else inlineHint">
              <div class="flex flex-wrap items-center gap-1.5 flex-1">
                <button *ngFor="let card of cardinalities" type="button" (click)="updateSelectedRelation({ cardinality: card })"
                  class="h-7 px-2 rounded-lg border text-[11px] font-mono font-bold cursor-pointer"
                  [ngClass]="rel.cardinality === card
                    ? (theme === 'dark' ? 'bg-white text-black border-white' : 'bg-neutral-950 text-white border-neutral-950')
                    : (theme === 'dark' ? 'border-white/[0.1] text-neutral-300' : 'border-neutral-200 text-neutral-700')">
                  {{ card }}
                </button>
                <input type="text" [ngModel]="rel.label || ''" (ngModelChange)="updateSelectedRelation({ label: $event })"
                  placeholder="Etiqueta relación..."
                  class="h-7 px-2.5 rounded-lg border text-xs font-mono outline-none w-32"
                  [ngClass]="theme === 'dark' ? 'bg-[#18181c] border-white/[0.12] text-white' : 'bg-white border-neutral-200 text-neutral-900'" />
              </div>
              <button type="button" (click)="deleteSelection()"
                class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-red-200 bg-red-50 text-red-700'">
                Eliminar
              </button>
            </ng-container>
            <ng-template #inlineHint>
              <span class="text-[11px] opacity-60">
                Doble clic para crear tabla · Arrastra los puntos laterales para unir relaciones (1:N, N:M) · Expande a pantalla completa para editar columnas.
              </span>
            </ng-template>
          </ng-template>
        </div>

        <!-- ═══════════════ MODAL IMPORTAR / EXPORTAR SQL DDL ═══════════════ -->
        <div
          *ngIf="sqlModalMode"
          (click)="sqlModalMode = null"
          class="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            (click)="$event.stopPropagation()"
            class="w-full max-w-xl rounded-2xl border p-4 space-y-3 shadow-2xl"
            [style.backgroundColor]="theme === 'dark' ? '#121216' : '#ffffff'"
            [ngClass]="theme === 'dark' ? 'border-white/[0.14] text-white' : 'border-neutral-200 text-neutral-900'">
            <div class="flex items-center justify-between">
              <h4 class="text-sm font-headline font-bold m-0">
                {{ sqlModalMode === 'import' ? 'Importar esquema desde CREATE TABLE' : 'SQL DDL Generado (CREATE TABLE)' }}
              </h4>
              <button type="button" (click)="sqlModalMode = null"
                class="w-7 h-7 rounded-lg border flex items-center justify-center text-sm cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.1] text-neutral-300' : 'border-neutral-200 text-neutral-600'">×</button>
            </div>
            <textarea
              [(ngModel)]="sqlText"
              rows="11"
              spellcheck="false"
              placeholder="CREATE TABLE usuarios (&#10;  id BIGINT PRIMARY KEY,&#10;  email VARCHAR(180) UNIQUE NOT NULL&#10;);"
              class="w-full p-3 rounded-xl border font-mono text-xs outline-none resize-y"
              [ngClass]="theme === 'dark' ? 'bg-[#09090b] border-white/[0.12] text-neutral-100' : 'bg-neutral-50 border-neutral-200 text-neutral-900'"></textarea>
            <p *ngIf="sqlError" class="text-xs text-red-500 m-0">{{ sqlError }}</p>
            <div class="flex items-center justify-end gap-2">
              <button type="button" (click)="sqlModalMode = null"
                class="h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.12] text-neutral-300' : 'border-neutral-200 text-neutral-700'">Cerrar</button>
              <button *ngIf="sqlModalMode === 'export'" type="button" (click)="copySqlDdl()"
                class="h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer border-0"
                style="background-color: #09090b; color: #ffffff !important;">Copiar SQL</button>
              <button *ngIf="sqlModalMode === 'import'" type="button" (click)="applySqlImport()"
                class="h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer border-0"
                style="background-color: #09090b; color: #ffffff !important;">Generar Diagrama</button>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
})
export class ErdBlockComponent implements OnChanges, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private hostEl = inject(ElementRef<HTMLElement>);

  @Input() diagram: ErdDiagram | null = null;
  @Input() theme: 'light' | 'dark' = 'light';
  @Output() diagramChange = new EventEmitter<ErdDiagram>();

  @ViewChild('shellEl') shellEl?: ElementRef<HTMLDivElement>;
  @ViewChild('canvasWrap') canvasWrap?: ElementRef<HTMLDivElement>;
  @ViewChild('svgCanvas') svgCanvas?: ElementRef<SVGSVGElement>;

  readonly Math = Math;
  readonly gridSize = ERD_GRID_SIZE;
  readonly headerHeight = ERD_HEADER_HEIGHT;
  readonly rowHeight = ERD_ROW_HEIGHT;
  readonly tones: ErdTone[] = ['neutral', 'blue', 'emerald', 'amber', 'violet', 'rose'];
  readonly cardinalities: ErdCardinality[] = ['1:1', '1:N', 'N:1', 'N:M'];

  readonly presets: ErdPreset[] = [
    {
      key: 'empty',
      label: 'Tabla vacía',
      hint: 'id PK + campo',
      name: 'nueva_tabla',
      tone: 'neutral',
      columns: [
        { name: 'id', type: 'BIGINT', pk: true },
        { name: 'nombre', type: 'VARCHAR(120)' }
      ]
    },
    {
      key: 'users',
      label: 'Usuarios / Auth',
      hint: 'id, email UK, rol',
      name: 'usuarios',
      tone: 'blue',
      columns: [
        { name: 'id', type: 'BIGINT', pk: true },
        { name: 'nombre', type: 'VARCHAR(120)' },
        { name: 'email', type: 'VARCHAR(180)', unique: true },
        { name: 'password', type: 'VARCHAR(255)' },
        { name: 'rol', type: 'VARCHAR(30)' }
      ]
    },
    {
      key: 'products',
      label: 'Productos',
      hint: 'id, precio, stock',
      name: 'productos',
      tone: 'emerald',
      columns: [
        { name: 'id', type: 'BIGINT', pk: true },
        { name: 'categoria_id', type: 'BIGINT', fk: true },
        { name: 'nombre', type: 'VARCHAR(150)' },
        { name: 'precio', type: 'DECIMAL(12,2)' },
        { name: 'stock', type: 'INT' }
      ]
    },
    {
      key: 'orders',
      label: 'Pedidos / Factura',
      hint: 'usuario_id FK, total',
      name: 'pedidos',
      tone: 'amber',
      columns: [
        { name: 'id', type: 'BIGINT', pk: true },
        { name: 'usuario_id', type: 'BIGINT', fk: true },
        { name: 'total', type: 'DECIMAL(12,2)' },
        { name: 'estado', type: 'VARCHAR(30)' },
        { name: 'created_at', type: 'TIMESTAMP' }
      ]
    },
    {
      key: 'pivot',
      label: 'Tabla Pivote N:M',
      hint: 'a_id FK, b_id FK',
      name: 'detalle_items',
      tone: 'violet',
      columns: [
        { name: 'id', type: 'BIGINT', pk: true },
        { name: 'pedido_id', type: 'BIGINT', fk: true },
        { name: 'producto_id', type: 'BIGINT', fk: true },
        { name: 'cantidad', type: 'INT' }
      ]
    },
    {
      key: 'audit',
      label: 'Logs / Auditoría',
      hint: 'accion, payload JSON',
      name: 'audit_logs',
      tone: 'rose',
      columns: [
        { name: 'id', type: 'BIGINT', pk: true },
        { name: 'usuario_id', type: 'BIGINT', fk: true, nullable: true },
        { name: 'accion', type: 'VARCHAR(80)' },
        { name: 'detalle', type: 'JSON', nullable: true },
        { name: 'created_at', type: 'TIMESTAMP' }
      ]
    }
  ];

  readonly uid = Math.random().toString(36).slice(2, 9);
  readonly gridPatternId = `erd-grid-${this.uid}`;

  model: ErdDiagram = createDefaultErdDiagram();
  selectedTableId: string | null = null;
  selectedRelationId: string | null = null;
  hoveredTableId: string | null = null;
  isFullscreen = false;
  isCanvasActive = false;
  feedback: string | null = null;
  sqlModalMode: 'import' | 'export' | null = null;
  sqlText = '';
  sqlError = '';

  undoStack: ErdDiagram[] = [];
  redoStack: ErdDiagram[] = [];

  isPanning = false;
  connectingFrom: { tableId: string; side: 'left' | 'right' } | null = null;
  connectingCursor: ErdPoint | null = null;

  private activeDragTableId: string | null = null;
  private pointerStartClient: ErdPoint = { x: 0, y: 0 };
  private dragInitialPos: ErdPoint = { x: 0, y: 0 };
  private panInitialViewport: ErdPoint = { x: 0, y: 0 };
  private dragDidMutate = false;
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['diagram'] && this.diagram) {
      this.model = cloneErdDiagram(this.diagram);
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.restoreShellFromBody();
    this.clearActivePointers();
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
  }

  get canvasTheme(): 'light' | 'dark' {
    return this.isFullscreen ? 'light' : this.theme;
  }

  get hasClipboard(): boolean {
    return erdClipboardTable !== null;
  }

  get selectedTable(): ErdTable | null {
    return this.selectedTableId ? this.model.tables.find(t => t.id === this.selectedTableId) || null : null;
  }

  get selectedRelation(): ErdRelation | null {
    return this.selectedRelationId ? this.model.relations.find(r => r.id === this.selectedRelationId) || null : null;
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  private showFeedback(msg: string): void {
    this.feedback = msg;
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => {
      this.feedback = null;
      this.cdr.markForCheck();
    }, 1400);
    this.cdr.markForCheck();
  }

  private pushUndo(): void {
    this.undoStack.push(cloneErdDiagram(this.model));
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack = [];
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(cloneErdDiagram(this.model));
    this.model = prev;
    this.emitChange();
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(cloneErdDiagram(this.model));
    this.model = next;
    this.emitChange();
  }

  private emitChange(): void {
    this.diagramChange.emit(cloneErdDiagram(this.model));
    this.cdr.markForCheck();
  }

  // ══════════════════ TABLAS, COLUMNAS Y RELACIONES ══════════════════
  addPresetTable(preset: ErdPreset, worldPos?: ErdPoint): void {
    this.pushUndo();
    const wrap = this.canvasWrap?.nativeElement;
    const cx = wrap ? wrap.clientWidth / 2 : 360;
    const cy = wrap ? wrap.clientHeight / 2 : 200;

    const baseX = worldPos
      ? worldPos.x - 128
      : (cx - this.model.viewport.x) / this.model.viewport.zoom - 128 + (this.model.tables.length % 4) * 28;
    const baseY = worldPos
      ? worldPos.y - 60
      : (cy - this.model.viewport.y) / this.model.viewport.zoom - 80 + (this.model.tables.length % 4) * 24;

    const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const newTable: ErdTable = {
      id,
      x: snapErdGrid(baseX),
      y: snapErdGrid(baseY),
      w: 256,
      name: preset.name,
      tone: preset.tone,
      columns: preset.columns.map((c, idx) => ({ ...c, id: `${id}-c${idx + 1}` }))
    };

    this.model.tables = [...this.model.tables, newTable];
    this.selectedTableId = newTable.id;
    this.selectedRelationId = null;
    this.emitChange();
  }

  onTitleChange(title: string): void {
    this.model.title = title;
    this.emitChange();
  }

  updateSelectedTable(patch: Partial<ErdTable>): void {
    if (!this.selectedTableId) return;
    this.model.tables = this.model.tables.map(t => (t.id === this.selectedTableId ? { ...t, ...patch } : t));
    this.emitChange();
  }

  addColumnToSelectedTable(): void {
    const table = this.selectedTable;
    if (!table) return;
    this.pushUndo();
    const col: ErdColumn = {
      id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 4)}`,
      name: `campo_${table.columns.length + 1}`,
      type: 'VARCHAR(120)'
    };
    this.updateSelectedTable({ columns: [...table.columns, col] });
  }

  updateColumn(colId: string, patch: Partial<ErdColumn>): void {
    const table = this.selectedTable;
    if (!table) return;
    const cols = table.columns.map(c => (c.id === colId ? { ...c, ...patch } : c));
    this.updateSelectedTable({ columns: cols });
  }

  deleteColumn(colId: string): void {
    const table = this.selectedTable;
    if (!table || table.columns.length <= 1) return;
    this.pushUndo();
    this.updateSelectedTable({ columns: table.columns.filter(c => c.id !== colId) });
  }

  copySelectedTable(): void {
    const table = this.selectedTable;
    if (!table) return;
    erdClipboardTable = { ...table, columns: table.columns.map(c => ({ ...c })) };
    erdPasteStep = 0;
    this.showFeedback('Copiado');
  }

  pasteCopiedTable(): void {
    if (!erdClipboardTable) return;
    this.pushUndo();
    erdPasteStep++;
    const offset = 32 * erdPasteStep;
    const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const copy: ErdTable = {
      ...erdClipboardTable,
      id,
      name: `${erdClipboardTable.name}_copia`,
      x: snapErdGrid(erdClipboardTable.x + offset),
      y: snapErdGrid(erdClipboardTable.y + offset),
      columns: erdClipboardTable.columns.map((c, idx) => ({ ...c, id: `${id}-c${idx + 1}` }))
    };
    this.model.tables = [...this.model.tables, copy];
    this.selectedTableId = copy.id;
    this.selectedRelationId = null;
    this.emitChange();
    this.showFeedback('Pegado');
  }

  duplicateSelectedTable(): void {
    this.copySelectedTable();
    this.pasteCopiedTable();
  }

  selectRelation(relId: string, event: PointerEvent): void {
    event.stopPropagation();
    this.selectedRelationId = relId;
    this.selectedTableId = null;
    this.cdr.markForCheck();
  }

  updateSelectedRelation(patch: Partial<ErdRelation>): void {
    if (!this.selectedRelationId) return;
    this.model.relations = this.model.relations.map(r => (r.id === this.selectedRelationId ? { ...r, ...patch } : r));
    this.emitChange();
  }

  reverseSelectedRelation(): void {
    const rel = this.selectedRelation;
    if (!rel) return;
    this.pushUndo();
    const flipCard: Record<ErdCardinality, ErdCardinality> = { '1:1': '1:1', '1:N': 'N:1', 'N:1': '1:N', 'N:M': 'N:M' };
    this.updateSelectedRelation({
      fromTable: rel.toTable,
      fromColumn: rel.toColumn,
      toTable: rel.fromTable,
      toColumn: rel.fromColumn,
      cardinality: flipCard[rel.cardinality]
    });
  }

  deleteSelection(): void {
    if (this.selectedTableId) {
      this.pushUndo();
      const id = this.selectedTableId;
      this.model.tables = this.model.tables.filter(t => t.id !== id);
      this.model.relations = this.model.relations.filter(r => r.fromTable !== id && r.toTable !== id);
      this.selectedTableId = null;
      this.emitChange();
      return;
    }
    if (this.selectedRelationId) {
      this.pushUndo();
      const id = this.selectedRelationId;
      this.model.relations = this.model.relations.filter(r => r.id !== id);
      this.selectedRelationId = null;
      this.emitChange();
    }
  }

  // ══════════════════ IMPORTAR / EXPORTAR SQL DDL ══════════════════
  openSqlModal(mode: 'import' | 'export'): void {
    this.sqlError = '';
    this.sqlModalMode = mode;
    this.sqlText = mode === 'export' ? erdToSqlDdl(this.model) : '';
    this.cdr.markForCheck();
  }

  copySqlDdl(): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(this.sqlText).then(() => {
        this.showFeedback('SQL copiado');
        this.sqlModalMode = null;
      });
    }
  }

  applySqlImport(): void {
    const parsed = parseSqlDdlToErd(this.sqlText, this.model.title || 'Modelo Relacional');
    if (!parsed) {
      this.sqlError = 'No se detectaron sentencias CREATE TABLE válidas (asegúrate de terminar cada sentencia con ;).';
      this.cdr.markForCheck();
      return;
    }
    this.pushUndo();
    this.model = parsed;
    this.selectedTableId = null;
    this.selectedRelationId = null;
    this.sqlModalMode = null;
    this.emitChange();
    this.showFeedback(`${parsed.tables.length} tablas importadas`);
    setTimeout(() => this.fitToView(), 60);
  }

  // ══════════════════ INTERACCIÓN CON LIENZO ══════════════════
  private clientToWorld(clientX: number, clientY: number): ErdPoint {
    const rect = this.svgCanvas?.nativeElement.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - this.model.viewport.x) / this.model.viewport.zoom,
      y: (clientY - rect.top - this.model.viewport.y) / this.model.viewport.zoom
    };
  }

  onCanvasPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.selectedTableId = null;
    this.selectedRelationId = null;
    this.isPanning = true;
    this.pointerStartClient = { x: event.clientX, y: event.clientY };
    this.panInitialViewport = { x: this.model.viewport.x, y: this.model.viewport.y };
    this.cdr.markForCheck();
  }

  onCanvasDoubleClick(event: MouseEvent): void {
    const tag = (event.target as HTMLElement)?.tagName.toLowerCase();
    if (tag === 'rect' || tag === 'svg') {
      this.addPresetTable(this.presets[0], this.clientToWorld(event.clientX, event.clientY));
    }
  }

  onCanvasWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.adjustZoom(event.deltaY < 0 ? 0.1 : -0.1);
  }

  onTablePointerDown(table: ErdTable, event: PointerEvent): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.selectedTableId = table.id;
    this.selectedRelationId = null;
    this.activeDragTableId = table.id;
    this.dragDidMutate = false;
    this.pointerStartClient = { x: event.clientX, y: event.clientY };
    this.dragInitialPos = { x: table.x, y: table.y };
    this.cdr.markForCheck();
  }

  onTablePointerUp(table: ErdTable, event: PointerEvent): void {
    if (this.connectingFrom && this.connectingFrom.tableId !== table.id) {
      event.stopPropagation();
      this.createRelation(this.connectingFrom.tableId, table.id);
      this.connectingFrom = null;
      this.connectingCursor = null;
      this.cdr.markForCheck();
    }
  }

  onPortPointerDown(table: ErdTable, side: 'left' | 'right', event: PointerEvent): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.connectingFrom = { tableId: table.id, side };
    this.connectingCursor = this.clientToWorld(event.clientX, event.clientY);
    this.cdr.markForCheck();
  }

  onPortPointerUp(table: ErdTable, event: PointerEvent): void {
    if (!this.connectingFrom || this.connectingFrom.tableId === table.id) return;
    event.stopPropagation();
    this.createRelation(this.connectingFrom.tableId, table.id);
    this.connectingFrom = null;
    this.connectingCursor = null;
    this.cdr.markForCheck();
  }

  private createRelation(fromId: string, toId: string): void {
    const fromTable = this.model.tables.find(t => t.id === fromId);
    const toTable = this.model.tables.find(t => t.id === toId);
    if (!fromTable || !toTable) return;

    this.pushUndo();
    const pk = fromTable.columns.find(c => c.pk)?.name || 'id';
    const fk = toTable.columns.find(c => c.fk)?.name || `${fromTable.name}_id`;
    const rel: ErdRelation = {
      id: `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      fromTable: fromId,
      fromColumn: pk,
      toTable: toId,
      toColumn: fk,
      cardinality: '1:N',
      identifying: true
    };
    this.model.relations = [...this.model.relations, rel];
    this.selectedRelationId = rel.id;
    this.selectedTableId = null;
    this.emitChange();
  }

  @HostListener('window:pointerdown', ['$event'])
  onWindowPointerDown(event: PointerEvent): void {
    const target = event.target as Node | null;
    const container = this.shellEl?.nativeElement || this.hostEl.nativeElement;
    if (target && !container.contains(target)) {
      if (this.isCanvasActive || this.selectedTableId || this.selectedRelationId) {
        this.isCanvasActive = false;
        this.selectedTableId = null;
        this.selectedRelationId = null;
        this.cdr.markForCheck();
      }
    }
  }

  @HostListener('window:pointermove', ['$event'])
  onWindowPointerMove(event: PointerEvent): void {
    if (this.isPanning) {
      const dx = event.clientX - this.pointerStartClient.x;
      const dy = event.clientY - this.pointerStartClient.y;
      this.model.viewport = {
        ...this.model.viewport,
        x: Math.round(this.panInitialViewport.x + dx),
        y: Math.round(this.panInitialViewport.y + dy)
      };
      this.cdr.markForCheck();
      return;
    }

    if (this.activeDragTableId) {
      const dx = (event.clientX - this.pointerStartClient.x) / this.model.viewport.zoom;
      const dy = (event.clientY - this.pointerStartClient.y) / this.model.viewport.zoom;
      if (!this.dragDidMutate && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        this.pushUndo();
        this.dragDidMutate = true;
      }
      if (this.dragDidMutate) {
        const nx = snapErdGrid(this.dragInitialPos.x + dx);
        const ny = snapErdGrid(this.dragInitialPos.y + dy);
        this.model.tables = this.model.tables.map(t => (t.id === this.activeDragTableId ? { ...t, x: nx, y: ny } : t));
        this.cdr.markForCheck();
      }
      return;
    }

    if (this.connectingFrom) {
      this.connectingCursor = this.clientToWorld(event.clientX, event.clientY);
      this.cdr.markForCheck();
    }
  }

  @HostListener('window:pointerup')
  onWindowPointerUp(): void {
    const shouldEmit = this.dragDidMutate || this.isPanning;
    this.clearActivePointers();
    if (shouldEmit) this.emitChange();
    else this.cdr.markForCheck();
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (!this.isCanvasActive && !this.selectedTableId && !this.selectedRelationId && !this.isFullscreen) return;
    const el = event.target as HTMLElement | null;
    const tag = el?.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || el?.isContentEditable) return;

    const key = event.key.toLowerCase();
    const hasMod = event.ctrlKey || event.metaKey;

    if (event.key === 'Escape') {
      if (this.sqlModalMode) this.sqlModalMode = null;
      else if (this.connectingFrom) { this.connectingFrom = null; this.connectingCursor = null; }
      else if (this.isFullscreen) this.toggleFullscreen();
      else { this.selectedTableId = null; this.selectedRelationId = null; }
      this.cdr.markForCheck();
      return;
    }

    if (hasMod && key === 'c' && this.selectedTableId) { event.preventDefault(); this.copySelectedTable(); return; }
    if (hasMod && key === 'v' && erdClipboardTable) { event.preventDefault(); this.pasteCopiedTable(); return; }
    if (hasMod && key === 'd' && this.selectedTableId) { event.preventDefault(); this.duplicateSelectedTable(); return; }
    if (hasMod && key === 'z') { event.preventDefault(); event.shiftKey ? this.redo() : this.undo(); return; }
    if (hasMod && key === 'y') { event.preventDefault(); this.redo(); return; }
    if ((event.key === 'Delete' || event.key === 'Backspace') && (this.selectedTableId || this.selectedRelationId)) {
      event.preventDefault();
      this.deleteSelection();
    }
  }

  private clearActivePointers(): void {
    this.isPanning = false;
    this.activeDragTableId = null;
    this.connectingFrom = null;
    this.connectingCursor = null;
    this.dragDidMutate = false;
  }

  // ══════════════════ ZOOM, PANTALLA COMPLETA Y EXPORTACIÓN ══════════════════
  adjustZoom(delta: number): void {
    const z = Number(Math.min(2.2, Math.max(0.35, this.model.viewport.zoom + delta)).toFixed(2));
    this.model.viewport = { ...this.model.viewport, zoom: z };
    this.emitChange();
  }

  fitToView(): void {
    if (this.model.tables.length === 0) {
      this.model.viewport = { x: 0, y: 0, zoom: 1 };
      this.emitChange();
      return;
    }
    const wrap = this.canvasWrap?.nativeElement;
    const vw = wrap?.clientWidth || 760;
    const vh = wrap?.clientHeight || 420;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const t of this.model.tables) {
      minX = Math.min(minX, t.x);
      minY = Math.min(minY, t.y);
      maxX = Math.max(maxX, t.x + t.w);
      maxY = Math.max(maxY, t.y + getErdTableHeight(t));
    }
    const pad = 48;
    const z = Number(Math.min(1.15, Math.max(0.4, Math.min(vw / (maxX - minX + pad * 2), vh / (maxY - minY + pad * 2)))).toFixed(2));
    this.model.viewport = {
      x: Math.round((vw - (maxX - minX) * z) / 2 - minX * z),
      y: Math.round((vh - (maxY - minY) * z) / 2 - minY * z),
      zoom: z
    };
    this.emitChange();
  }

  toggleFullscreen(): void {
    const next = !this.isFullscreen;
    this.isFullscreen = next;
    const shell = this.shellEl?.nativeElement;
    if (typeof document !== 'undefined' && shell) {
      if (next) {
        document.body.appendChild(shell);
        document.body.style.overflow = 'hidden';
      } else {
        this.restoreShellFromBody();
      }
    }
    this.cdr.markForCheck();
    setTimeout(() => this.fitToView(), 80);
  }

  private restoreShellFromBody(): void {
    if (typeof document === 'undefined') return;
    const shell = this.shellEl?.nativeElement;
    if (shell && shell.parentNode === document.body) {
      this.hostEl.nativeElement.appendChild(shell);
    }
    document.body.style.overflow = '';
  }

  exportSvg(): void {
    const svgEl = this.svgCanvas?.nativeElement;
    if (!svgEl) return;
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('style', `background:${this.canvasTheme === 'dark' ? '#09090b' : '#ffffff'}`);
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(this.model.title || 'modelo-bd').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ══════════════════ GEOMETRÍA Y ESTILOS ══════════════════
  getTableHeight(table: ErdTable): number {
    return getErdTableHeight(table);
  }

  getHeaderPath(t: ErdTable): string {
    const r = 12;
    const h = ERD_HEADER_HEIGHT;
    return `M ${t.x} ${t.y + h} L ${t.x} ${t.y + r} Q ${t.x} ${t.y} ${t.x + r} ${t.y} L ${t.x + t.w - r} ${t.y} Q ${t.x + t.w} ${t.y} ${t.x + t.w} ${t.y + r} L ${t.x + t.w} ${t.y + h} Z`;
  }

  getRelationGeometry(rel: ErdRelation): ErdRelationGeometry | null {
    const f = this.model.tables.find(t => t.id === rel.fromTable);
    const t = this.model.tables.find(tb => tb.id === rel.toTable);
    if (!f || !t) return null;
    return computeErdRelationGeometry(f, t, rel);
  }

  getRelationBadge(rel: ErdRelation): string {
    return rel.label ? `${rel.cardinality} · ${rel.label}` : rel.cardinality;
  }

  getTempConnectionPath(): string {
    if (!this.connectingFrom || !this.connectingCursor) return '';
    const t = this.model.tables.find(tb => tb.id === this.connectingFrom!.tableId);
    if (!t) return '';
    const sx = this.connectingFrom.side === 'right' ? t.x + t.w : t.x;
    const sy = t.y + getErdTableHeight(t) / 2;
    return `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${this.connectingCursor.x.toFixed(1)} ${this.connectingCursor.y.toFixed(1)}`;
  }

  getTableHeaderFill(t: ErdTable): string {
    const pal = ERD_TONES[t.tone || 'neutral'];
    return this.canvasTheme === 'dark' ? pal.headerDark : pal.headerLight;
  }

  getTableStroke(t: ErdTable): string {
    const pal = ERD_TONES[t.tone || 'neutral'];
    return this.canvasTheme === 'dark' ? pal.strokeDark : pal.strokeLight;
  }

  getTableAccent(t: ErdTable): string {
    const pal = ERD_TONES[t.tone || 'neutral'];
    return this.canvasTheme === 'dark' ? pal.accentDark : pal.accentLight;
  }

  getToneSwatch(tone: ErdTone): string {
    return ERD_TONES[tone].swatch;
  }

  truncate(text: string, max: number): string {
    return text.length > max ? text.slice(0, max - 1) + '…' : text;
  }
}
