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
  ARCH_GRID_SIZE,
  ARCH_NODE_DEFAULTS,
  ArchArrowType,
  ArchEdge,
  ArchEdgeGeometry,
  ArchEdgeStyle,
  ArchNode,
  ArchNodeKind,
  ArchPoint,
  ArchPort,
  ArchTone,
  ArchitectureDiagram,
  cloneArchitectureDiagram,
  computeEdgeGeometry,
  createDefaultArchitectureDiagram,
  getPortPoint,
  isContainerKind,
  snapToGrid
} from '../architecture.utils';

interface PaletteItem {
  kind: ArchNodeKind;
  label: string;
  hint: string;
  title: string;
}

interface PaletteSection {
  title: string;
  items: PaletteItem[];
}

interface TonePalette {
  fillLight: string;
  strokeLight: string;
  accentLight: string;
  fillDark: string;
  strokeDark: string;
  accentDark: string;
  swatch: string;
}

const MAX_HISTORY = 25;

// Portapapeles compartido en memoria entre pizarras de arquitectura (0 KB extra)
let archClipboardNode: ArchNode | null = null;
let archPasteStep = 0;

const TONE_MAP: Record<ArchTone, TonePalette> = {
  neutral: {
    fillLight: '#ffffff',
    strokeLight: '#d4d4d8',
    accentLight: '#18181b',
    fillDark: '#141417',
    strokeDark: '#2e2e35',
    accentDark: '#f4f4f5',
    swatch: '#71717a'
  },
  blue: {
    fillLight: '#f8fbff',
    strokeLight: '#93c5fd',
    accentLight: '#1d4ed8',
    fillDark: '#101827',
    strokeDark: '#2563eb',
    accentDark: '#60a5fa',
    swatch: '#3b82f6'
  },
  emerald: {
    fillLight: '#f4fdf8',
    strokeLight: '#86efac',
    accentLight: '#047857',
    fillDark: '#0f1f19',
    strokeDark: '#059669',
    accentDark: '#34d399',
    swatch: '#10b981'
  },
  amber: {
    fillLight: '#fffdf5',
    strokeLight: '#fcd34d',
    accentLight: '#b45309',
    fillDark: '#1f1a10',
    strokeDark: '#d97706',
    accentDark: '#fbbf24',
    swatch: '#f59e0b'
  },
  violet: {
    fillLight: '#faf8ff',
    strokeLight: '#c4b5fd',
    accentLight: '#6d28d9',
    fillDark: '#191426',
    strokeDark: '#7c3aed',
    accentDark: '#a78bfa',
    swatch: '#8b5cf6'
  },
  rose: {
    fillLight: '#fff7f8',
    strokeLight: '#fda4af',
    accentLight: '#be123c',
    fillDark: '#241318',
    strokeDark: '#e11d48',
    accentDark: '#fb7185',
    swatch: '#f43f5e'
  }
};

@Component({
  selector: 'app-architecture-block',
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
        class="arch-shell border transition-all duration-200 select-none overflow-hidden flex flex-col w-full"
        [ngClass]="[
          isFullscreen ? 'h-full rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.35)]' : 'rounded-2xl',
          theme === 'dark'
            ? 'bg-[#0c0c0e] border-white/[0.12] text-neutral-100'
            : 'bg-white border-neutral-200/90 text-neutral-900 shadow-xs'
        ]">

      <!-- ═══════════════ BARRA SUPERIOR: TÍTULO + PALETA + CONTROLES ═══════════════ -->
      <div
        class="border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
        [ngClass]="[
          isFullscreen ? 'px-4 sm:px-5 py-2.5' : 'px-3 py-2',
          theme === 'dark' ? 'bg-[#111114] border-white/[0.08]' : 'bg-neutral-50/90 border-neutral-200/80'
        ]">

        <!-- Título editable + contador -->
        <div class="flex items-center gap-2 min-w-0">
          <span
            class="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0"
            [ngClass]="theme === 'dark' ? 'bg-white/[0.05] border-white/[0.1] text-white' : 'bg-white border-neutral-200 text-neutral-800'">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9">
              <rect x="3" y="4" width="7" height="6" rx="1.5" />
              <rect x="14" y="14" width="7" height="6" rx="1.5" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M10 7h4a2 2 0 012 2v5" />
            </svg>
          </span>
          <input
            type="text"
            [ngModel]="model.title"
            (ngModelChange)="onTitleChange($event)"
            placeholder="Título del diagrama"
            class="bg-transparent border-0 outline-none text-xs sm:text-[13px] font-headline font-bold tracking-tight w-40 sm:w-52 truncate focus:ring-0"
            [ngClass]="theme === 'dark' ? 'text-white placeholder:text-neutral-500' : 'text-neutral-950 placeholder:text-neutral-400'" />
          <span
            class="hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-md border"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] text-neutral-400' : 'border-neutral-200 text-neutral-500'">
            {{ model.nodes.length }}n · {{ model.edges.length }}r
          </span>
          <span
            *ngIf="clipboardFeedback"
            class="inline-flex text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border"
            [ngClass]="theme === 'dark' ? 'border-white/[0.18] bg-white/[0.08] text-white' : 'border-neutral-300 bg-neutral-900 text-white'">
            {{ clipboardFeedback }}
          </span>
        </div>

        <!-- Controles de historial, zoom, exportar y pantalla completa -->
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" (click)="undo()" [disabled]="undoStack.length === 0" title="Deshacer (Ctrl+Z)"
            class="h-7 w-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" /></svg>
          </button>
          <button type="button" (click)="redo()" [disabled]="redoStack.length === 0" title="Rehacer (Ctrl+Y)"
            class="h-7 w-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 15l6-6m0 0l-6-6m6 6H9a6 6 0 000 12h3" /></svg>
          </button>

          <div class="w-px h-4 mx-0.5" [ngClass]="theme === 'dark' ? 'bg-white/[0.1]' : 'bg-neutral-200'"></div>

          <button type="button" (click)="adjustZoom(-0.15)" title="Alejar"
            class="h-7 w-7 rounded-lg border flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">−</button>
          <button type="button" (click)="fitToView()" title="Ajustar vista"
            class="h-7 px-2 rounded-lg border text-[10.5px] font-mono font-semibold tabular-nums cursor-pointer transition-colors"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
            {{ Math.round(model.viewport.zoom * 100) }}%
          </button>
          <button type="button" (click)="adjustZoom(0.15)" title="Acercar"
            class="h-7 w-7 rounded-lg border flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">+</button>

          <div class="w-px h-4 mx-0.5" [ngClass]="theme === 'dark' ? 'bg-white/[0.1]' : 'bg-neutral-200'"></div>

          <button type="button" (click)="exportSvg()" title="Descargar SVG"
            class="h-7 px-2 rounded-lg border inline-flex items-center gap-1 text-[10.5px] font-headline font-semibold cursor-pointer transition-colors"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /></svg>
            <span class="hidden md:inline">SVG</span>
          </button>

          <button type="button" (click)="toggleFullscreen()" [title]="isFullscreen ? 'Salir de pantalla completa' : 'Expandir pizarra'"
            class="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors"
            [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
            <svg *ngIf="!isFullscreen" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
            <svg *ngIf="isFullscreen" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" /></svg>
          </button>
        </div>
      </div>

      <!-- ═══════════════ PALETA HORIZONTAL (SOLO MODO INLINE) ═══════════════ -->
      <div
        *ngIf="!isFullscreen"
        class="px-3 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0"
        [ngClass]="theme === 'dark' ? 'bg-[#0e0e11] border-white/[0.06]' : 'bg-white border-neutral-100'">
        <span class="text-[10px] font-mono uppercase tracking-wider opacity-50 shrink-0 mr-0.5">Agregar:</span>
        <button
          *ngFor="let item of palette"
          type="button"
          (click)="addNode(item.kind)"
          [title]="item.title"
          class="h-7 px-2.5 rounded-lg border text-[11px] font-headline font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all active:scale-95"
          [ngClass]="theme === 'dark'
            ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.09] text-neutral-200 hover:text-white'
            : 'border-neutral-200/90 bg-neutral-50/80 hover:bg-neutral-100 text-neutral-800'">
          <span>{{ item.label }}</span>
        </button>
      </div>

      <!-- ═══════════════ CUERPO PRINCIPAL (LATERALES EN PANTALLA COMPLETA + LIENZO) ═══════════════ -->
      <div class="flex flex-1 min-h-0 overflow-hidden">

        <!-- PANEL LATERAL IZQUIERDO: SECCIONES DESPLEGABLES EN FONDO NEGRO (SOLO PANTALLA COMPLETA) -->
        <aside
          *ngIf="isFullscreen"
          class="w-56 sm:w-64 border-r border-white/[0.1] p-4 flex flex-col gap-3 overflow-y-auto shrink-0 force-white"
          style="background-color: #0a0a0a; color: #ffffff !important;">
          <div class="space-y-2 pb-2.5 border-b border-white/[0.1]">
            <p class="text-[10px] font-mono uppercase tracking-[0.16em] m-0" style="color: #a1a1aa !important;">
              Contenedores y Formas
            </p>
            <input
              type="text"
              [(ngModel)]="paletteQuery"
              placeholder="Filtrar forma..."
              class="w-full h-8 px-2.5 rounded-lg border border-white/[0.12] bg-[#141418] placeholder:text-neutral-500 text-xs outline-none focus:border-white/30"
              style="color: #ffffff !important; background-color: #141418 !important;" />
          </div>

          <div *ngFor="let section of filteredPaletteSections" class="space-y-1.5">
            <button
              type="button"
              (click)="toggleSection(section.title)"
              class="w-full px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-white/[0.06] border-0 bg-transparent">
              <span class="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] truncate" style="color: #d4d4d8 !important;">
                {{ section.title }}
              </span>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-white/[0.08]" style="color: #a1a1aa !important;">
                  {{ section.items.length }}
                </span>
                <svg class="w-3.5 h-3.5 transition-transform duration-200"
                     [class.rotate-180]="isSectionOpen(section.title)"
                     style="color: #a1a1aa !important;"
                     fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
              </div>
            </button>

            <div *ngIf="isSectionOpen(section.title)" class="space-y-1.5 pl-0.5">
              <button
                *ngFor="let item of section.items"
                type="button"
                (click)="addNode(item.kind)"
                [title]="item.title"
                class="w-full px-2.5 py-2 rounded-xl border border-white/[0.1] bg-[#141418] hover:bg-[#1e1e24] hover:border-white/[0.24] text-left flex items-center justify-between gap-2 cursor-pointer transition-all active:scale-[0.98]"
                style="background-color: #141418; color: #ffffff !important;">
                <div class="min-w-0">
                  <div class="text-xs font-headline font-semibold truncate" style="color: #ffffff !important;">{{ item.label }}</div>
                  <div class="text-[10px] font-mono truncate" style="color: #a1a1aa !important;">{{ item.hint }}</div>
                </div>
                <span class="w-5 h-5 rounded-md border border-white/[0.16] bg-white/[0.05] flex items-center justify-center text-xs font-bold shrink-0" style="color: #f4f4f5 !important;">+</span>
              </button>
            </div>
          </div>
        </aside>

        <!-- LIENZO SVG INTERACTIVO (SIEMPRE BLANCO EN PANTALLA COMPLETA) -->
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

        <svg
          #svgCanvas
          class="w-full h-full block"
          xmlns="http://www.w3.org/2000/svg">
          <defs>
            <!-- Cuadrícula de puntos ligera -->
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

            <!-- Flechas SVG -->
            <marker [id]="arrowEndId" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" [attr.fill]="canvasTheme === 'dark' ? '#a1a1aa' : '#52525b'" />
            </marker>
            <marker [id]="arrowEndSelectedId" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" [attr.fill]="canvasTheme === 'dark' ? '#ffffff' : '#09090b'" />
            </marker>
          </defs>

          <!-- Fondo punteado -->
          <rect width="100%" height="100%" [attr.fill]="'url(#' + gridPatternId + ')'" />

          <!-- Mundo transformado (pan + zoom) -->
          <g [attr.transform]="'translate(' + model.viewport.x + ',' + model.viewport.y + ') scale(' + model.viewport.zoom + ')'">

            <!-- CAPA 1: CONTENEDORES / GRUPOS (detrás de nodos y aristas) -->
            <g *ngFor="let node of groupNodes; trackBy: trackById"
               (pointerdown)="onNodePointerDown(node, $event)"
               (mouseenter)="hoveredNodeId = node.id"
               (mouseleave)="hoveredNodeId = hoveredNodeId === node.id ? null : hoveredNodeId"
               class="cursor-move">
              <rect
                [attr.x]="node.x"
                [attr.y]="node.y"
                [attr.width]="node.w"
                [attr.height]="node.h"
                rx="16"
                [attr.fill]="getGroupFill(node)"
                [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                [attr.stroke-width]="selectedNodeId === node.id ? 2 : 1.5"
                [attr.stroke-dasharray]="node.kind === 'cluster' ? null : (node.kind === 'vpc' ? '10 4 3 4' : '6 4')" />
              <!-- Encabezado de contenedor -->
              <rect
                [attr.x]="node.x + 10"
                [attr.y]="node.y + 8"
                [attr.width]="Math.min(node.w - 20, Math.max(96, node.label.length * 7.6 + 24))"
                height="24"
                rx="8"
                [attr.fill]="canvasTheme === 'dark' ? '#16161b' : '#ffffff'"
                [attr.stroke]="getNodeStroke(node)"
                stroke-width="1" />
              <text
                [attr.x]="node.x + 20"
                [attr.y]="node.y + 24"
                font-size="11"
                font-weight="700"
                font-family="ui-sans-serif, system-ui, sans-serif"
                [attr.fill]="getNodeAccent(node)">
                {{ truncate(node.label, 28) }}
              </text>
              <text
                *ngIf="node.sublabel"
                [attr.x]="node.x + node.w - 14"
                [attr.y]="node.y + 23"
                text-anchor="end"
                font-size="10"
                font-family="ui-monospace, monospace"
                [attr.fill]="theme === 'dark' ? '#71717a' : '#71717a'">
                {{ truncate(node.sublabel, 24) }}
              </text>

              <!-- Tirador de redimensionamiento del contenedor -->
              <g *ngIf="selectedNodeId === node.id || hoveredNodeId === node.id"
                 (pointerdown)="onResizePointerDown(node, $event)"
                 class="cursor-nwse-resize">
                <rect
                  [attr.x]="node.x + node.w - 14"
                  [attr.y]="node.y + node.h - 14"
                  width="12"
                  height="12"
                  rx="3"
                  [attr.fill]="canvasTheme === 'dark' ? '#ffffff' : '#09090b'" />
              </g>
            </g>

            <!-- CAPA 2: RELACIONES / CONECTORES -->
            <g *ngFor="let edge of model.edges; trackBy: trackById">
              <ng-container *ngIf="getEdgeGeometry(edge) as geom">
                <!-- Área táctil amplia invisible -->
                <path
                  [attr.d]="geom.path"
                  fill="none"
                  stroke="transparent"
                  stroke-width="16"
                  class="cursor-pointer"
                  (pointerdown)="selectEdge(edge.id, $event)" />

                <!-- Trazo visible -->
                <path
                  [attr.d]="geom.path"
                  fill="none"
                  [attr.stroke]="selectedEdgeId === edge.id ? (canvasTheme === 'dark' ? '#ffffff' : '#09090b') : (canvasTheme === 'dark' ? '#a1a1aa' : '#52525b')"
                  [attr.stroke-width]="selectedEdgeId === edge.id ? 2.4 : 1.7"
                  [attr.stroke-dasharray]="edge.style === 'dashed' ? '7 5' : (edge.style === 'dotted' ? '2.5 4' : null)"
                  [attr.marker-end]="edge.arrow !== 'none' ? 'url(#' + (selectedEdgeId === edge.id ? arrowEndSelectedId : arrowEndId) + ')' : null"
                  [attr.marker-start]="edge.arrow === 'both' ? 'url(#' + (selectedEdgeId === edge.id ? arrowEndSelectedId : arrowEndId) + ')' : null"
                  class="pointer-events-none" />

                <!-- Etiqueta en punto medio -->
                <g *ngIf="edge.label"
                   (pointerdown)="selectEdge(edge.id, $event)"
                   class="cursor-pointer">
                  <rect
                    [attr.x]="geom.labelX - Math.max(26, edge.label.length * 3.8 + 10)"
                    [attr.y]="geom.labelY - 10"
                    [attr.width]="Math.max(52, edge.label.length * 7.6 + 20)"
                    height="20"
                    rx="7"
                    [attr.fill]="theme === 'dark' ? '#141418' : '#ffffff'"
                    [attr.stroke]="selectedEdgeId === edge.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : (theme === 'dark' ? '#2e2e35' : '#d4d4d8')"
                    stroke-width="1.2" />
                  <text
                    [attr.x]="geom.labelX"
                    [attr.y]="geom.labelY + 3.5"
                    text-anchor="middle"
                    font-size="10.5"
                    font-weight="600"
                    font-family="ui-monospace, monospace"
                    [attr.fill]="theme === 'dark' ? '#f4f4f5' : '#18181b'">
                    {{ edge.label }}
                  </text>
                </g>
              </ng-container>
            </g>

            <!-- Línea temporal mientras se arrastra una nueva conexión -->
            <path
              *ngIf="connectingFrom && connectingCursor"
              [attr.d]="getTempConnectionPath()"
              fill="none"
              [attr.stroke]="theme === 'dark' ? '#ffffff' : '#09090b'"
              stroke-width="1.8"
              stroke-dasharray="5 4"
              [attr.marker-end]="'url(#' + arrowEndSelectedId + ')'"
              class="pointer-events-none" />

            <!-- CAPA 3: NODOS DE ARQUITECTURA -->
            <g *ngFor="let node of shapeNodes; trackBy: trackById"
               (pointerdown)="onNodePointerDown(node, $event)"
               (pointerup)="onNodePointerUp(node, $event)"
               (mouseenter)="hoveredNodeId = node.id"
               (mouseleave)="hoveredNodeId = hoveredNodeId === node.id ? null : hoveredNodeId"
               class="cursor-move">

              <!-- Forma según tipo -->
              <ng-container [ngSwitch]="node.kind">
                <!-- DATABASE (Cilindro SVG) -->
                <g *ngSwitchCase="'database'">
                  <path
                    [attr.d]="getDatabaseBodyPath(node)"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                  <ellipse
                    [attr.cx]="node.x + node.w / 2"
                    [attr.cy]="node.y + 11"
                    [attr.rx]="node.w / 2"
                    ry="11"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                </g>

                <!-- QUEUE (Cápsula) -->
                <g *ngSwitchCase="'queue'">
                  <rect
                    [attr.x]="node.x"
                    [attr.y]="node.y"
                    [attr.width]="node.w"
                    [attr.height]="node.h"
                    [attr.rx]="node.h / 2"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                  <line [attr.x1]="node.x + 22" [attr.y1]="node.y + 12" [attr.x2]="node.x + 22" [attr.y2]="node.y + node.h - 12" [attr.stroke]="getNodeStroke(node)" stroke-width="1.2" opacity="0.7" />
                  <line [attr.x1]="node.x + node.w - 22" [attr.y1]="node.y + 12" [attr.x2]="node.x + node.w - 22" [attr.y2]="node.y + node.h - 12" [attr.stroke]="getNodeStroke(node)" stroke-width="1.2" opacity="0.7" />
                </g>

                <!-- CACHE (Octágono técnico) -->
                <g *ngSwitchCase="'cache'">
                  <polygon
                    [attr.points]="getOctagonPoints(node)"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                </g>

                <!-- LOAD BALANCER (Hexágono horizontal) -->
                <g *ngSwitchCase="'loadbalancer'">
                  <polygon
                    [attr.points]="getHexagonPoints(node)"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                </g>

                <!-- LAMBDA (Paralelogramo serverless) -->
                <g *ngSwitchCase="'lambda'">
                  <polygon
                    [attr.points]="getParallelogramPoints(node)"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                </g>

                <!-- USER (Pill de actor) -->
                <g *ngSwitchCase="'user'">
                  <rect
                    [attr.x]="node.x"
                    [attr.y]="node.y"
                    [attr.width]="node.w"
                    [attr.height]="node.h"
                    rx="32"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                </g>

                <!-- STORAGE (Carpeta / Bucket) -->
                <g *ngSwitchCase="'storage'">
                  <path
                    [attr.d]="getStoragePath(node)"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                </g>

                <!-- MOBILE (Marco vertical tipo dispositivo) -->
                <g *ngSwitchCase="'mobile'">
                  <rect
                    [attr.x]="node.x"
                    [attr.y]="node.y"
                    [attr.width]="node.w"
                    [attr.height]="node.h"
                    rx="18"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                  <rect [attr.x]="node.x + node.w / 2 - 14" [attr.y]="node.y + 6" width="28" height="3" rx="1.5" [attr.fill]="getNodeStroke(node)" />
                </g>

                <!-- GATEWAY (Doble marco técnico) -->
                <g *ngSwitchCase="'gateway'">
                  <rect
                    [attr.x]="node.x"
                    [attr.y]="node.y"
                    [attr.width]="node.w"
                    [attr.height]="node.h"
                    rx="12"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                  <rect
                    [attr.x]="node.x + 4"
                    [attr.y]="node.y + 4"
                    [attr.width]="node.w - 8"
                    [attr.height]="node.h - 8"
                    rx="9"
                    fill="none"
                    [attr.stroke]="getNodeAccent(node)"
                    stroke-width="1"
                    opacity="0.35" />
                </g>

                <!-- NOTE (Nota técnica con esquina doblada) -->
                <g *ngSwitchCase="'note'">
                  <path
                    [attr.d]="getNotePath(node)"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5" />
                  <path
                    [attr.d]="'M ' + (node.x + node.w - 14) + ' ' + node.y + ' L ' + (node.x + node.w - 14) + ' ' + (node.y + 14) + ' L ' + (node.x + node.w) + ' ' + (node.y + 14)"
                    fill="none"
                    [attr.stroke]="getNodeStroke(node)"
                    stroke-width="1.2" />
                </g>

                <!-- AUTH / AI / WORKER / CLIENT / SERVICE / CLOUD -->
                <g *ngSwitchDefault>
                  <rect
                    [attr.x]="node.x"
                    [attr.y]="node.y"
                    [attr.width]="node.w"
                    [attr.height]="node.h"
                    [attr.rx]="node.kind === 'cloud' ? 22 : 13"
                    [attr.fill]="getNodeFill(node)"
                    [attr.stroke]="selectedNodeId === node.id ? (theme === 'dark' ? '#ffffff' : '#09090b') : getNodeStroke(node)"
                    [attr.stroke-width]="selectedNodeId === node.id ? 2.2 : 1.5"
                    [attr.stroke-dasharray]="node.kind === 'cloud' ? '5 3' : null" />
                  <rect
                    *ngIf="node.kind === 'service' || node.kind === 'ai'"
                    [attr.x]="node.x + 12"
                    [attr.y]="node.y"
                    width="34"
                    height="3"
                    rx="1.5"
                    [attr.fill]="getNodeAccent(node)" />
                  <rect
                    *ngIf="node.kind === 'worker' || node.kind === 'auth'"
                    [attr.x]="node.x"
                    [attr.y]="node.y + 12"
                    width="3.5"
                    [attr.height]="node.h - 24"
                    rx="1.75"
                    [attr.fill]="getNodeAccent(node)" />
                  <g *ngIf="node.kind === 'client'">
                    <circle [attr.cx]="node.x + 14" [attr.cy]="node.y + 11" r="2.2" [attr.fill]="getNodeStroke(node)" />
                    <circle [attr.cx]="node.x + 22" [attr.cy]="node.y + 11" r="2.2" [attr.fill]="getNodeStroke(node)" />
                    <circle [attr.cx]="node.x + 30" [attr.cy]="node.y + 11" r="2.2" [attr.fill]="getNodeStroke(node)" />
                  </g>
                </g>
              </ng-container>

              <!-- Etiqueta tipo micro-badge -->
              <text
                [attr.x]="node.x + node.w / 2"
                [attr.y]="node.y + (node.kind === 'database' ? 39 : (node.sublabel ? node.h / 2 - 3 : node.h / 2 + 4))"
                text-anchor="middle"
                font-size="12.5"
                font-weight="700"
                font-family="ui-sans-serif, system-ui, sans-serif"
                [attr.fill]="canvasTheme === 'dark' ? '#fafafa' : '#09090b'"
                class="pointer-events-none">
                {{ truncate(node.label, 22) }}
              </text>
              <text
                *ngIf="node.sublabel"
                [attr.x]="node.x + node.w / 2"
                [attr.y]="node.y + (node.kind === 'database' ? 56 : node.h / 2 + 15)"
                text-anchor="middle"
                font-size="10.5"
                font-family="ui-monospace, monospace"
                [attr.fill]="canvasTheme === 'dark' ? '#a1a1aa' : '#52525b'"
                class="pointer-events-none">
                {{ truncate(node.sublabel, 24) }}
              </text>

              <!-- CAPA 4: PUERTOS MAGNÉTICOS DE CONEXIÓN -->
              <g *ngIf="selectedNodeId === node.id || hoveredNodeId === node.id || connectingFrom">
                <circle
                  *ngFor="let p of ports"
                  [attr.cx]="getNodePortPoint(node, p).x"
                  [attr.cy]="getNodePortPoint(node, p).y"
                  r="5.5"
                  [attr.fill]="canvasTheme === 'dark' ? '#09090b' : '#ffffff'"
                  [attr.stroke]="canvasTheme === 'dark' ? '#ffffff' : '#09090b'"
                  stroke-width="1.8"
                  class="cursor-crosshair"
                  (pointerdown)="onPortPointerDown(node, p, $event)"
                  (pointerup)="onPortPointerUp(node, p, $event)" />
              </g>
            </g>

          </g>
        </svg>
        </div>

        <!-- PANEL LATERAL DERECHO: PROPIEDADES Y ACCIONES EN FONDO NEGRO (SOLO PANTALLA COMPLETA) -->
        <aside
          *ngIf="isFullscreen"
          class="w-60 sm:w-[272px] border-l border-white/[0.1] p-4 flex flex-col justify-between gap-4 overflow-y-auto shrink-0 force-white"
          style="background-color: #0a0a0a; color: #ffffff !important;">

          <div class="space-y-3">
            <p class="text-[10px] font-mono uppercase tracking-[0.16em] pb-2 border-b border-white/[0.1] m-0" style="color: #a1a1aa !important;">
              {{ selectedNode ? 'Propiedades del Nodo' : (selectedEdge ? 'Propiedades de Relación' : 'Acciones Rápidas') }}
            </p>

            <!-- Inspector Lateral: Nodo -->
            <ng-container *ngIf="selectedNode as node">
              <div class="space-y-3">
                <div>
                  <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Nombre</label>
                  <input type="text" [ngModel]="node.label" (ngModelChange)="updateSelectedNode({ label: $event })"
                    class="w-full h-8 px-2.5 rounded-lg border border-white/[0.14] bg-[#141418] text-xs font-semibold outline-none focus:border-white/35"
                    style="color: #ffffff !important; background-color: #141418 !important;" />
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Tecnología / Subtítulo</label>
                  <input type="text" [ngModel]="node.sublabel || ''" (ngModelChange)="updateSelectedNode({ sublabel: $event })"
                    class="w-full h-8 px-2.5 rounded-lg border border-white/[0.14] bg-[#141418] text-xs font-mono outline-none focus:border-white/35"
                    style="color: #e4e4e7 !important; background-color: #141418 !important;" />
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase mb-1.5" style="color: #a1a1aa !important;">Tono</label>
                  <div class="flex items-center gap-2">
                    <button *ngFor="let t of tones" type="button" (click)="updateSelectedNode({ tone: t })"
                      class="w-5 h-5 rounded-full cursor-pointer transition-transform"
                      [class.scale-125]="(node.tone || 'neutral') === t"
                      [style.backgroundColor]="getToneSwatch(t)"
                      [style.outline]="(node.tone || 'neutral') === t ? '2px solid #ffffff' : 'none'"
                      style="outline-offset: 2px;"></button>
                  </div>
                </div>
                <div class="pt-2 grid grid-cols-2 gap-1.5">
                  <button type="button" (click)="copySelectedNode()"
                    class="h-8 px-2 rounded-lg border border-white/[0.12] bg-[#141418] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                    style="color: #ffffff !important;">Copiar</button>
                  <button type="button" (click)="duplicateSelectedNode()"
                    class="h-8 px-2 rounded-lg border border-white/[0.12] bg-[#141418] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                    style="color: #ffffff !important;">Duplicar</button>
                  <button type="button" (click)="deleteSelection()"
                    class="col-span-2 h-8 px-2 rounded-lg border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 text-[11px] font-semibold cursor-pointer"
                    style="color: #fca5a5 !important;">Eliminar nodo</button>
                </div>
              </div>
            </ng-container>

            <!-- Inspector Lateral: Relación -->
            <ng-container *ngIf="!selectedNode && selectedEdge as edge">
              <div class="space-y-3">
                <div>
                  <label class="block text-[10px] font-mono uppercase mb-1" style="color: #a1a1aa !important;">Etiqueta</label>
                  <input type="text" [ngModel]="edge.label || ''" (ngModelChange)="updateSelectedEdge({ label: $event })"
                    placeholder="REST, SQL, Async..."
                    class="w-full h-8 px-2.5 rounded-lg border border-white/[0.14] bg-[#141418] placeholder:text-neutral-500 text-xs font-mono outline-none focus:border-white/35"
                    style="color: #ffffff !important; background-color: #141418 !important;" />
                </div>
                <div class="grid grid-cols-2 gap-1.5">
                  <button type="button" (click)="cycleEdgeStyle()"
                    class="h-8 px-2 rounded-lg border border-white/[0.12] bg-[#141418] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                    style="color: #ffffff !important;">
                    {{ edge.style === 'dashed' ? 'Guiones' : (edge.style === 'dotted' ? 'Puntos' : 'Sólida') }}
                  </button>
                  <button type="button" (click)="cycleEdgeArrow()"
                    class="h-8 px-2 rounded-lg border border-white/[0.12] bg-[#141418] hover:bg-[#1e1e24] text-[11px] font-mono font-bold cursor-pointer"
                    style="color: #ffffff !important;">
                    {{ edge.arrow === 'both' ? '↔ Doble' : (edge.arrow === 'none' ? '— Línea' : '→ Flecha') }}
                  </button>
                  <button type="button" (click)="reverseSelectedEdge()"
                    class="col-span-2 h-8 px-2 rounded-lg border border-white/[0.12] bg-[#141418] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer"
                    style="color: #ffffff !important;">Invertir sentido</button>
                  <button type="button" (click)="deleteSelection()"
                    class="col-span-2 h-8 px-2 rounded-lg border border-red-500/35 bg-red-500/15 hover:bg-red-500/25 text-[11px] font-semibold cursor-pointer"
                    style="color: #fca5a5 !important;">Eliminar relación</button>
                </div>
              </div>
            </ng-container>

            <!-- Sin selección: Acciones rápidas -->
            <ng-container *ngIf="!selectedNode && !selectedEdge">
              <div class="space-y-1.5">
                <button type="button" (click)="pasteCopiedNode()" [disabled]="!hasClipboard"
                  class="w-full h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#141418] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  style="color: #ffffff !important;">
                  <span style="color: #ffffff !important;">Pegar nodo</span><kbd class="text-[9.5px] font-mono" style="color: #a1a1aa !important;">Ctrl+V</kbd>
                </button>
                <button type="button" (click)="fitToView()"
                  class="w-full h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#141418] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
                  style="color: #ffffff !important;">
                  <span style="color: #ffffff !important;">Centrar diagrama</span><span class="text-[10px] font-mono" style="color: #a1a1aa !important;">Fit</span>
                </button>
                <button type="button" (click)="exportSvg()"
                  class="w-full h-8 px-2.5 rounded-lg border border-white/[0.1] bg-[#141418] hover:bg-[#1e1e24] text-xs font-semibold text-left flex items-center justify-between cursor-pointer"
                  style="color: #ffffff !important;">
                  <span style="color: #ffffff !important;">Exportar vector</span><span class="text-[10px] font-mono" style="color: #a1a1aa !important;">.SVG</span>
                </button>
              </div>
            </ng-container>
          </div>

          <!-- Leyenda compacta de atajos -->
          <div class="pt-3 border-t border-white/[0.1] space-y-1 text-[10.5px] font-mono" style="color: #a1a1aa !important;">
            <div class="flex justify-between"><span>Copiar / Pegar</span><span style="color: #f4f4f5 !important;">Ctrl+C / V</span></div>
            <div class="flex justify-between"><span>Deshacer / Rehacer</span><span style="color: #f4f4f5 !important;">Ctrl+Z / Y</span></div>
            <div class="flex justify-between"><span>Eliminar</span><span style="color: #f4f4f5 !important;">Supr</span></div>
            <div class="flex justify-between"><span>Salir pantalla comp.</span><span style="color: #f4f4f5 !important;">Esc</span></div>
          </div>
        </aside>
      </div>

      <!-- ═══════════════ INSPECTOR CONTEXTUAL COMPACTO (SOLO MODO INLINE) ═══════════════ -->
      <div
        *ngIf="!isFullscreen"
        class="px-3 py-2 border-t min-h-[44px] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        [ngClass]="theme === 'dark' ? 'bg-[#111114] border-white/[0.08]' : 'bg-neutral-50/90 border-neutral-200/80'">

        <!-- Inspector de Nodo Seleccionado -->
        <ng-container *ngIf="selectedNode as node; else edgeOrHint">
          <div class="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <input
              type="text"
              [ngModel]="node.label"
              (ngModelChange)="updateSelectedNode({ label: $event })"
              placeholder="Nombre del componente"
              class="h-7 px-2.5 rounded-lg border text-xs font-semibold outline-none w-36 sm:w-44"
              [ngClass]="theme === 'dark' ? 'bg-[#18181c] border-white/[0.12] text-white' : 'bg-white border-neutral-200 text-neutral-900'" />
            <input
              type="text"
              [ngModel]="node.sublabel || ''"
              (ngModelChange)="updateSelectedNode({ sublabel: $event })"
              placeholder="Tecnología / detalle"
              class="h-7 px-2.5 rounded-lg border text-xs font-mono outline-none w-32 sm:w-40"
              [ngClass]="theme === 'dark' ? 'bg-[#18181c] border-white/[0.12] text-neutral-200' : 'bg-white border-neutral-200 text-neutral-700'" />

            <!-- Tonos sutiles -->
            <div class="flex items-center gap-1">
              <button
                *ngFor="let t of tones"
                type="button"
                (click)="updateSelectedNode({ tone: t })"
                [title]="'Tono ' + t"
                class="w-4 h-4 rounded-full cursor-pointer transition-transform"
                [class.scale-125]="(node.tone || 'neutral') === t"
                [style.backgroundColor]="getToneSwatch(t)"
                [style.outline]="(node.tone || 'neutral') === t ? (theme === 'dark' ? '2px solid #fff' : '2px solid #09090b') : 'none'"
                style="outline-offset: 1px;"></button>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" (click)="duplicateSelectedNode()"
              class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors"
              [ngClass]="theme === 'dark' ? 'border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              Duplicar
            </button>
            <button type="button" (click)="deleteSelection()"
              class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors"
              [ngClass]="theme === 'dark' ? 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300' : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'">
              Eliminar
            </button>
          </div>
        </ng-container>

        <!-- Inspector de Relación Seleccionada o Ayuda -->
        <ng-template #edgeOrHint>
          <ng-container *ngIf="selectedEdge as edge; else emptyHint">
            <div class="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <span class="text-[10.5px] font-mono uppercase opacity-60">Relación:</span>
              <input
                type="text"
                [ngModel]="edge.label || ''"
                (ngModelChange)="updateSelectedEdge({ label: $event })"
                placeholder="REST, SQL, Async..."
                class="h-7 px-2.5 rounded-lg border text-xs font-mono outline-none w-36"
                [ngClass]="theme === 'dark' ? 'bg-[#18181c] border-white/[0.12] text-white' : 'bg-white border-neutral-200 text-neutral-900'" />
              <button type="button" (click)="cycleEdgeStyle()"
                class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200' : 'border-neutral-200 bg-white text-neutral-700'">
                {{ edge.style === 'dashed' ? 'Guiones' : (edge.style === 'dotted' ? 'Puntos' : 'Sólida') }}
              </button>
              <button type="button" (click)="cycleEdgeArrow()"
                class="h-7 px-2.5 rounded-lg border text-[11px] font-mono font-bold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200' : 'border-neutral-200 bg-white text-neutral-700'">
                {{ edge.arrow === 'both' ? '↔' : (edge.arrow === 'none' ? '—' : '→') }}
              </button>
              <button type="button" (click)="reverseSelectedEdge()"
                class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer"
                [ngClass]="theme === 'dark' ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200' : 'border-neutral-200 bg-white text-neutral-700'">
                Invertir
              </button>
            </div>
            <button type="button" (click)="deleteSelection()"
              class="h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer shrink-0"
              [ngClass]="theme === 'dark' ? 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300' : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'">
              Eliminar
            </button>
          </ng-container>

          <ng-template #emptyHint>
            <span class="text-[11px] opacity-60">
              Doble clic para crear nodo · Arrastra puntos para conectar · Ctrl+C / Ctrl+V para copiar y pegar · Arrastra el fondo para mover.
            </span>
          </ng-template>
        </ng-template>
      </div>
      </div>
    </div>
  `
})
export class ArchitectureBlockComponent implements OnChanges, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private hostEl = inject(ElementRef<HTMLElement>);

  @Input() diagram: ArchitectureDiagram | null = null;
  @Input() theme: 'light' | 'dark' = 'light';
  @Output() diagramChange = new EventEmitter<ArchitectureDiagram>();

  @ViewChild('shellEl') shellEl?: ElementRef<HTMLDivElement>;
  @ViewChild('canvasWrap') canvasWrap?: ElementRef<HTMLDivElement>;
  @ViewChild('svgCanvas') svgCanvas?: ElementRef<SVGSVGElement>;

  readonly Math = Math;
  readonly gridSize = ARCH_GRID_SIZE;
  readonly ports: Exclude<ArchPort, 'auto'>[] = ['top', 'right', 'bottom', 'left'];
  readonly tones: ArchTone[] = ['neutral', 'blue', 'emerald', 'amber', 'violet', 'rose'];

  readonly paletteSections: PaletteSection[] = [
    {
      title: 'Contenedores y Zonas',
      items: [
        { kind: 'group', label: 'Contenedor', hint: 'Capa / Módulo', title: 'Agregar contenedor lógico redimensionable' },
        { kind: 'vpc', label: 'VPC / Red', hint: 'Subred privada', title: 'Agregar zona de red VPC' },
        { kind: 'cluster', label: 'Cluster / K8s', hint: 'Nodos & Pods', title: 'Agregar contenedor de cluster' }
      ]
    },
    {
      title: 'Clientes y Entrada',
      items: [
        { kind: 'user', label: 'Usuario / Actor', hint: 'Persona / Rol', title: 'Agregar actor o usuario' },
        { kind: 'client', label: 'Cliente Web', hint: 'Angular / SPA', title: 'Agregar aplicación web' },
        { kind: 'mobile', label: 'App Móvil', hint: 'iOS / Android', title: 'Agregar aplicación móvil' },
        { kind: 'gateway', label: 'API Gateway', hint: 'Routing · Auth', title: 'Agregar API Gateway' },
        { kind: 'loadbalancer', label: 'Load Balancer', hint: 'Nginx / ALB', title: 'Agregar balanceador de carga' }
      ]
    },
    {
      title: 'Cómputo y Lógica',
      items: [
        { kind: 'service', label: 'Servicio / API', hint: 'REST / Micro', title: 'Agregar servicio o microservicio' },
        { kind: 'worker', label: 'Worker / Cron', hint: 'Jobs Async', title: 'Agregar worker en segundo plano' },
        { kind: 'lambda', label: 'Serverless Fn', hint: 'Lambda / Edge', title: 'Agregar función serverless' },
        { kind: 'auth', label: 'Auth / IAM', hint: 'Sanctum / OAuth', title: 'Agregar servicio de identidad y auth' }
      ]
    },
    {
      title: 'Datos y Mensajería',
      items: [
        { kind: 'database', label: 'Base de Datos', hint: 'SQL / NoSQL', title: 'Agregar base de datos' },
        { kind: 'cache', label: 'Caché', hint: 'Redis / CDN', title: 'Agregar caché en memoria o CDN' },
        { kind: 'storage', label: 'Storage / Bucket', hint: 'S3 / Archivos', title: 'Agregar almacenamiento de objetos' },
        { kind: 'queue', label: 'Cola / Broker', hint: 'Kafka / Queue', title: 'Agregar cola o bus de eventos' }
      ]
    },
    {
      title: 'Cloud, IA y Notas',
      items: [
        { kind: 'cloud', label: 'Servicio Cloud', hint: 'API Externa', title: 'Agregar servicio cloud de terceros' },
        { kind: 'ai', label: 'Modelo IA / LLM', hint: 'Groq / Gemini', title: 'Agregar motor de IA o LLM' },
        { kind: 'note', label: 'Nota Técnica', hint: 'Anotación', title: 'Agregar nota o decisión técnica' }
      ]
    }
  ];

  readonly palette: PaletteItem[] = this.paletteSections.flatMap(s => s.items);
  paletteQuery = '';
  openSections: Record<string, boolean> = {
    'Contenedores y Zonas': true,
    'Clientes y Entrada': true,
    'Cómputo y Lógica': true,
    'Datos y Mensajería': false,
    'Cloud, IA y Notas': false
  };

  get canvasTheme(): 'light' | 'dark' {
    return this.isFullscreen ? 'light' : this.theme;
  }

  toggleSection(title: string): void {
    this.openSections[title] = !this.openSections[title];
    this.cdr.markForCheck();
  }

  isSectionOpen(title: string): boolean {
    if (this.paletteQuery.trim()) return true;
    return !!this.openSections[title];
  }

  get filteredPaletteSections(): PaletteSection[] {
    const q = this.paletteQuery.trim().toLowerCase();
    if (!q) return this.paletteSections;
    return this.paletteSections
      .map(s => ({
        title: s.title,
        items: s.items.filter(i => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q) || s.title.toLowerCase().includes(q))
      }))
      .filter(s => s.items.length > 0);
  }

  readonly uid = Math.random().toString(36).slice(2, 9);
  readonly gridPatternId = `arch-grid-${this.uid}`;
  readonly arrowEndId = `arch-arrow-${this.uid}`;
  readonly arrowEndSelectedId = `arch-arrow-sel-${this.uid}`;

  model: ArchitectureDiagram = createDefaultArchitectureDiagram();
  selectedNodeId: string | null = null;
  selectedEdgeId: string | null = null;
  hoveredNodeId: string | null = null;
  isFullscreen = false;
  isCanvasActive = false;
  clipboardFeedback: string | null = null;
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  undoStack: ArchitectureDiagram[] = [];
  redoStack: ArchitectureDiagram[] = [];

  // Interacción activa
  isPanning = false;
  connectingFrom: { nodeId: string; port: Exclude<ArchPort, 'auto'> } | null = null;
  connectingCursor: ArchPoint | null = null;

  private activeDragNodeId: string | null = null;
  private activeResizeNodeId: string | null = null;
  private pointerStartClient: ArchPoint = { x: 0, y: 0 };
  private dragInitialPos: ArchPoint = { x: 0, y: 0 };
  private resizeInitialSize: { w: number; h: number } = { w: 0, h: 0 };
  private panInitialViewport: ArchPoint = { x: 0, y: 0 };
  private dragDidMutate = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['diagram'] && this.diagram) {
      this.model = cloneArchitectureDiagram(this.diagram);
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    this.restoreShellFromBody();
    this.clearActivePointers();
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = null;
    }
  }

  get hasClipboard(): boolean {
    return archClipboardNode !== null;
  }

  get groupNodes(): ArchNode[] {
    return this.model.nodes.filter(n => isContainerKind(n.kind));
  }

  get shapeNodes(): ArchNode[] {
    return this.model.nodes.filter(n => !isContainerKind(n.kind));
  }

  get selectedNode(): ArchNode | null {
    return this.selectedNodeId ? this.model.nodes.find(n => n.id === this.selectedNodeId) || null : null;
  }

  get selectedEdge(): ArchEdge | null {
    return this.selectedEdgeId ? this.model.edges.find(e => e.id === this.selectedEdgeId) || null : null;
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  // ══════════════════ HISTORIAL (UNDO / REDO ACOTADO) ══════════════════
  private pushUndoSnapshot(): void {
    this.undoStack.push(cloneArchitectureDiagram(this.model));
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(cloneArchitectureDiagram(this.model));
    this.model = prev;
    this.emitChange();
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(cloneArchitectureDiagram(this.model));
    this.model = next;
    this.emitChange();
  }

  private emitChange(): void {
    this.diagramChange.emit(cloneArchitectureDiagram(this.model));
    this.cdr.markForCheck();
  }

  // ══════════════════ CREACIÓN Y EDICIÓN DE NODOS / ARISTAS ══════════════════
  addNode(kind: ArchNodeKind, worldPos?: ArchPoint): void {
    this.pushUndoSnapshot();
    const defaults = ARCH_NODE_DEFAULTS[kind];
    const wrap = this.canvasWrap?.nativeElement;
    const centerClientX = wrap ? wrap.clientWidth / 2 : 360;
    const centerClientY = wrap ? wrap.clientHeight / 2 : 200;

    const baseX = worldPos
      ? worldPos.x - defaults.w / 2
      : (centerClientX - this.model.viewport.x) / this.model.viewport.zoom - defaults.w / 2 + (this.model.nodes.length % 5) * 20;
    const baseY = worldPos
      ? worldPos.y - defaults.h / 2
      : (centerClientY - this.model.viewport.y) / this.model.viewport.zoom - defaults.h / 2 + (this.model.nodes.length % 4) * 18;

    const newNode: ArchNode = {
      id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      x: snapToGrid(baseX),
      y: snapToGrid(baseY),
      w: defaults.w,
      h: defaults.h,
      label: defaults.label,
      sublabel: defaults.sublabel,
      tone: defaults.tone
    };

    this.model.nodes = [...this.model.nodes, newNode];
    this.selectedNodeId = newNode.id;
    this.selectedEdgeId = null;
    this.emitChange();
  }

  onTitleChange(title: string): void {
    this.model.title = title;
    this.emitChange();
  }

  updateSelectedNode(patch: Partial<ArchNode>): void {
    if (!this.selectedNodeId) return;
    this.model.nodes = this.model.nodes.map(n => (n.id === this.selectedNodeId ? { ...n, ...patch } : n));
    this.emitChange();
  }

  private showClipboardFeedback(label: string): void {
    this.clipboardFeedback = label;
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => {
      this.clipboardFeedback = null;
      this.cdr.markForCheck();
    }, 1300);
    this.cdr.markForCheck();
  }

  copySelectedNode(): void {
    const node = this.selectedNode;
    if (!node) return;
    archClipboardNode = { ...node };
    archPasteStep = 0;
    this.showClipboardFeedback('Copiado');
  }

  pasteCopiedNode(): void {
    if (!archClipboardNode) return;
    this.pushUndoSnapshot();
    archPasteStep++;
    const offset = 24 * archPasteStep;
    const pasted: ArchNode = {
      ...archClipboardNode,
      id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      x: snapToGrid(archClipboardNode.x + offset),
      y: snapToGrid(archClipboardNode.y + offset)
    };
    this.model.nodes = [...this.model.nodes, pasted];
    this.selectedNodeId = pasted.id;
    this.selectedEdgeId = null;
    this.emitChange();
    this.showClipboardFeedback('Pegado');
  }

  duplicateSelectedNode(): void {
    const node = this.selectedNode;
    if (!node) return;
    this.pushUndoSnapshot();
    const copy: ArchNode = {
      ...node,
      id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      x: snapToGrid(node.x + 32),
      y: snapToGrid(node.y + 32)
    };
    this.model.nodes = [...this.model.nodes, copy];
    this.selectedNodeId = copy.id;
    this.selectedEdgeId = null;
    this.emitChange();
  }

  selectEdge(edgeId: string, event: PointerEvent): void {
    event.stopPropagation();
    this.selectedEdgeId = edgeId;
    this.selectedNodeId = null;
    this.cdr.markForCheck();
  }

  updateSelectedEdge(patch: Partial<ArchEdge>): void {
    if (!this.selectedEdgeId) return;
    this.model.edges = this.model.edges.map(e => (e.id === this.selectedEdgeId ? { ...e, ...patch } : e));
    this.emitChange();
  }

  cycleEdgeStyle(): void {
    const edge = this.selectedEdge;
    if (!edge) return;
    this.pushUndoSnapshot();
    const order: ArchEdgeStyle[] = ['solid', 'dashed', 'dotted'];
    const next = order[(order.indexOf(edge.style || 'solid') + 1) % order.length];
    this.updateSelectedEdge({ style: next });
  }

  cycleEdgeArrow(): void {
    const edge = this.selectedEdge;
    if (!edge) return;
    this.pushUndoSnapshot();
    const order: ArchArrowType[] = ['arrow', 'both', 'none'];
    const next = order[(order.indexOf(edge.arrow || 'arrow') + 1) % order.length];
    this.updateSelectedEdge({ arrow: next });
  }

  reverseSelectedEdge(): void {
    const edge = this.selectedEdge;
    if (!edge) return;
    this.pushUndoSnapshot();
    this.updateSelectedEdge({
      from: edge.to,
      to: edge.from,
      fromPort: edge.toPort || 'auto',
      toPort: edge.fromPort || 'auto'
    });
  }

  deleteSelection(): void {
    if (this.selectedNodeId) {
      this.pushUndoSnapshot();
      const id = this.selectedNodeId;
      this.model.nodes = this.model.nodes.filter(n => n.id !== id);
      this.model.edges = this.model.edges.filter(e => e.from !== id && e.to !== id);
      this.selectedNodeId = null;
      this.emitChange();
      return;
    }

    if (this.selectedEdgeId) {
      this.pushUndoSnapshot();
      const id = this.selectedEdgeId;
      this.model.edges = this.model.edges.filter(e => e.id !== id);
      this.selectedEdgeId = null;
      this.emitChange();
    }
  }

  // ══════════════════ INTERACCIÓN CON LIENZO (PAN / DRAG / RESIZE / CONECTAR) ══════════════════
  private clientToWorld(clientX: number, clientY: number): ArchPoint {
    const rect = this.svgCanvas?.nativeElement.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - this.model.viewport.x) / this.model.viewport.zoom,
      y: (clientY - rect.top - this.model.viewport.y) / this.model.viewport.zoom
    };
  }

  onCanvasPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.selectedNodeId = null;
    this.selectedEdgeId = null;
    this.isPanning = true;
    this.pointerStartClient = { x: event.clientX, y: event.clientY };
    this.panInitialViewport = { x: this.model.viewport.x, y: this.model.viewport.y };
    this.cdr.markForCheck();
  }

  onCanvasDoubleClick(event: MouseEvent): void {
    if ((event.target as HTMLElement)?.tagName.toLowerCase() === 'rect' || (event.target as HTMLElement)?.tagName.toLowerCase() === 'svg') {
      const world = this.clientToWorld(event.clientX, event.clientY);
      this.addNode('service', world);
    }
  }

  onCanvasWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.1 : -0.1;
    this.adjustZoom(delta);
  }

  onNodePointerDown(node: ArchNode, event: PointerEvent): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.selectedNodeId = node.id;
    this.selectedEdgeId = null;
    this.activeDragNodeId = node.id;
    this.dragDidMutate = false;
    this.pointerStartClient = { x: event.clientX, y: event.clientY };
    this.dragInitialPos = { x: node.x, y: node.y };
    this.cdr.markForCheck();
  }

  onNodePointerUp(node: ArchNode, event: PointerEvent): void {
    if (this.connectingFrom && this.connectingFrom.nodeId !== node.id) {
      event.stopPropagation();
      this.createEdge(this.connectingFrom.nodeId, this.connectingFrom.port, node.id, 'auto');
      this.connectingFrom = null;
      this.connectingCursor = null;
      this.cdr.markForCheck();
    }
  }

  onResizePointerDown(node: ArchNode, event: PointerEvent): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.selectedNodeId = node.id;
    this.activeResizeNodeId = node.id;
    this.dragDidMutate = false;
    this.pointerStartClient = { x: event.clientX, y: event.clientY };
    this.resizeInitialSize = { w: node.w, h: node.h };
    this.cdr.markForCheck();
  }

  onPortPointerDown(node: ArchNode, port: Exclude<ArchPort, 'auto'>, event: PointerEvent): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    this.connectingFrom = { nodeId: node.id, port };
    this.connectingCursor = this.clientToWorld(event.clientX, event.clientY);
    this.cdr.markForCheck();
  }

  onPortPointerUp(node: ArchNode, port: Exclude<ArchPort, 'auto'>, event: PointerEvent): void {
    if (!this.connectingFrom || this.connectingFrom.nodeId === node.id) return;
    event.stopPropagation();
    this.createEdge(this.connectingFrom.nodeId, this.connectingFrom.port, node.id, port);
    this.connectingFrom = null;
    this.connectingCursor = null;
    this.cdr.markForCheck();
  }

  private createEdge(fromId: string, fromPort: ArchPort, toId: string, toPort: ArchPort): void {
    const exists = this.model.edges.some(e => e.from === fromId && e.to === toId);
    if (exists) return;

    this.pushUndoSnapshot();
    const edge: ArchEdge = {
      id: `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      from: fromId,
      to: toId,
      fromPort,
      toPort,
      style: 'solid',
      arrow: 'arrow'
    };
    this.model.edges = [...this.model.edges, edge];
    this.selectedEdgeId = edge.id;
    this.selectedNodeId = null;
    this.emitChange();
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

    if (this.activeDragNodeId) {
      const dx = (event.clientX - this.pointerStartClient.x) / this.model.viewport.zoom;
      const dy = (event.clientY - this.pointerStartClient.y) / this.model.viewport.zoom;
      if (!this.dragDidMutate && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        this.pushUndoSnapshot();
        this.dragDidMutate = true;
      }
      if (this.dragDidMutate) {
        const nextX = snapToGrid(this.dragInitialPos.x + dx);
        const nextY = snapToGrid(this.dragInitialPos.y + dy);
        this.model.nodes = this.model.nodes.map(n =>
          n.id === this.activeDragNodeId ? { ...n, x: nextX, y: nextY } : n
        );
        this.cdr.markForCheck();
      }
      return;
    }

    if (this.activeResizeNodeId) {
      const dx = (event.clientX - this.pointerStartClient.x) / this.model.viewport.zoom;
      const dy = (event.clientY - this.pointerStartClient.y) / this.model.viewport.zoom;
      if (!this.dragDidMutate && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        this.pushUndoSnapshot();
        this.dragDidMutate = true;
      }
      if (this.dragDidMutate) {
        const nextW = Math.max(160, snapToGrid(this.resizeInitialSize.w + dx));
        const nextH = Math.max(112, snapToGrid(this.resizeInitialSize.h + dy));
        this.model.nodes = this.model.nodes.map(n =>
          n.id === this.activeResizeNodeId ? { ...n, w: nextW, h: nextH } : n
        );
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
    if (shouldEmit) {
      this.emitChange();
    } else {
      this.cdr.markForCheck();
    }
  }

  @HostListener('window:pointerdown', ['$event'])
  onWindowPointerDown(event: PointerEvent): void {
    const target = event.target as Node | null;
    const container = this.shellEl?.nativeElement || this.hostEl.nativeElement;
    if (target && !container.contains(target)) {
      if (this.isCanvasActive || this.selectedNodeId || this.selectedEdgeId) {
        this.isCanvasActive = false;
        this.selectedNodeId = null;
        this.selectedEdgeId = null;
        this.cdr.markForCheck();
      }
    }
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (!this.isCanvasActive && !this.selectedNodeId && !this.selectedEdgeId && !this.isFullscreen) return;
    const targetEl = event.target as HTMLElement | null;
    const tag = targetEl?.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || targetEl?.isContentEditable) return;

    const key = event.key.toLowerCase();
    const hasMod = event.ctrlKey || event.metaKey;

    if (event.key === 'Escape') {
      if (this.connectingFrom) {
        this.connectingFrom = null;
        this.connectingCursor = null;
      } else if (this.isFullscreen) {
        this.toggleFullscreen();
      } else {
        this.selectedNodeId = null;
        this.selectedEdgeId = null;
      }
      this.cdr.markForCheck();
      return;
    }

    if (hasMod && key === 'c' && this.selectedNodeId) {
      event.preventDefault();
      this.copySelectedNode();
      return;
    }

    if (hasMod && key === 'v' && archClipboardNode) {
      event.preventDefault();
      this.pasteCopiedNode();
      return;
    }

    if (hasMod && key === 'd' && this.selectedNodeId) {
      event.preventDefault();
      this.duplicateSelectedNode();
      return;
    }

    if (hasMod && key === 'z') {
      event.preventDefault();
      event.shiftKey ? this.redo() : this.undo();
      return;
    }

    if (hasMod && key === 'y') {
      event.preventDefault();
      this.redo();
      return;
    }

    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (this.selectedNodeId || this.selectedEdgeId) {
        event.preventDefault();
        this.deleteSelection();
      }
    }
  }

  private clearActivePointers(): void {
    this.isPanning = false;
    this.activeDragNodeId = null;
    this.activeResizeNodeId = null;
    this.connectingFrom = null;
    this.connectingCursor = null;
    this.dragDidMutate = false;
  }

  // ══════════════════ ZOOM, AJUSTE, PANTALLA COMPLETA Y EXPORTACIÓN ══════════════════
  adjustZoom(delta: number): void {
    const nextZoom = Number(Math.min(2.2, Math.max(0.35, this.model.viewport.zoom + delta)).toFixed(2));
    this.model.viewport = { ...this.model.viewport, zoom: nextZoom };
    this.emitChange();
  }

  fitToView(): void {
    if (this.model.nodes.length === 0) {
      this.model.viewport = { x: 0, y: 0, zoom: 1 };
      this.emitChange();
      return;
    }

    const wrap = this.canvasWrap?.nativeElement;
    const viewW = wrap?.clientWidth || 760;
    const viewH = wrap?.clientHeight || 420;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of this.model.nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    }

    const pad = 44;
    const contentW = Math.max(120, maxX - minX + pad * 2);
    const contentH = Math.max(120, maxY - minY + pad * 2);
    const zoom = Number(Math.min(1.2, Math.max(0.4, Math.min(viewW / contentW, viewH / contentH))).toFixed(2));

    const x = Math.round((viewW - (maxX - minX) * zoom) / 2 - minX * zoom);
    const y = Math.round((viewH - (maxY - minY) * zoom) / 2 - minY * zoom);

    this.model.viewport = { x, y, zoom };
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
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(clone);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (this.model.title || 'arquitectura').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.href = url;
    link.download = `${safeName}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ══════════════════ GEOMETRÍA Y ESTILOS VECTORIALES ══════════════════
  getEdgeGeometry(edge: ArchEdge): ArchEdgeGeometry | null {
    const from = this.model.nodes.find(n => n.id === edge.from);
    const to = this.model.nodes.find(n => n.id === edge.to);
    if (!from || !to) return null;
    return computeEdgeGeometry(from, to, edge);
  }

  getNodePortPoint(node: ArchNode, port: Exclude<ArchPort, 'auto'>): ArchPoint {
    return getPortPoint(node, port);
  }

  getTempConnectionPath(): string {
    if (!this.connectingFrom || !this.connectingCursor) return '';
    const fromNode = this.model.nodes.find(n => n.id === this.connectingFrom!.nodeId);
    if (!fromNode) return '';
    const start = getPortPoint(fromNode, this.connectingFrom.port);
    const end = this.connectingCursor;
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }

  getDatabaseBodyPath(n: ArchNode): string {
    const rx = n.w / 2;
    const ry = 11;
    const topY = n.y + ry;
    const bottomY = n.y + n.h - ry;
    return `M ${n.x} ${topY} L ${n.x} ${bottomY} A ${rx} ${ry} 0 0 0 ${n.x + n.w} ${bottomY} L ${n.x + n.w} ${topY} Z`;
  }

  getOctagonPoints(n: ArchNode): string {
    const c = 14;
    return [
      `${n.x + c},${n.y}`,
      `${n.x + n.w - c},${n.y}`,
      `${n.x + n.w},${n.y + c}`,
      `${n.x + n.w},${n.y + n.h - c}`,
      `${n.x + n.w - c},${n.y + n.h}`,
      `${n.x + c},${n.y + n.h}`,
      `${n.x},${n.y + n.h - c}`,
      `${n.x},${n.y + c}`
    ].join(' ');
  }

  getHexagonPoints(n: ArchNode): string {
    const c = 18;
    const midY = n.y + n.h / 2;
    return [
      `${n.x + c},${n.y}`,
      `${n.x + n.w - c},${n.y}`,
      `${n.x + n.w},${midY}`,
      `${n.x + n.w - c},${n.y + n.h}`,
      `${n.x + c},${n.y + n.h}`,
      `${n.x},${midY}`
    ].join(' ');
  }

  getParallelogramPoints(n: ArchNode): string {
    const skew = 14;
    return [
      `${n.x + skew},${n.y}`,
      `${n.x + n.w},${n.y}`,
      `${n.x + n.w - skew},${n.y + n.h}`,
      `${n.x},${n.y + n.h}`
    ].join(' ');
  }

  getStoragePath(n: ArchNode): string {
    const tabW = Math.min(64, n.w * 0.42);
    const tabH = 12;
    return `M ${n.x} ${n.y + 8} Q ${n.x} ${n.y} ${n.x + 8} ${n.y} L ${n.x + tabW} ${n.y} L ${n.x + tabW + 10} ${n.y + tabH} L ${n.x + n.w - 8} ${n.y + tabH} Q ${n.x + n.w} ${n.y + tabH} ${n.x + n.w} ${n.y + tabH + 8} L ${n.x + n.w} ${n.y + n.h - 8} Q ${n.x + n.w} ${n.y + n.h} ${n.x + n.w - 8} ${n.y + n.h} L ${n.x + 8} ${n.y + n.h} Q ${n.x} ${n.y + n.h} ${n.x} ${n.y + n.h - 8} Z`;
  }

  getNotePath(n: ArchNode): string {
    const fold = 14;
    return `M ${n.x} ${n.y} L ${n.x + n.w - fold} ${n.y} L ${n.x + n.w} ${n.y + fold} L ${n.x + n.w} ${n.y + n.h} L ${n.x} ${n.y + n.h} Z`;
  }

  getNodeFill(node: ArchNode): string {
    const pal = TONE_MAP[node.tone || 'neutral'];
    return this.canvasTheme === 'dark' ? pal.fillDark : pal.fillLight;
  }

  getGroupFill(node: ArchNode): string {
    return this.canvasTheme === 'dark' ? 'rgba(255,255,255,0.025)' : 'rgba(24,24,27,0.025)';
  }

  getNodeStroke(node: ArchNode): string {
    const pal = TONE_MAP[node.tone || 'neutral'];
    return this.canvasTheme === 'dark' ? pal.strokeDark : pal.strokeLight;
  }

  getNodeAccent(node: ArchNode): string {
    const pal = TONE_MAP[node.tone || 'neutral'];
    return this.canvasTheme === 'dark' ? pal.accentDark : pal.accentLight;
  }

  getToneSwatch(tone: ArchTone): string {
    return TONE_MAP[tone].swatch;
  }

  truncate(text: string, max: number): string {
    return text.length > max ? text.slice(0, max - 1) + '…' : text;
  }
}
