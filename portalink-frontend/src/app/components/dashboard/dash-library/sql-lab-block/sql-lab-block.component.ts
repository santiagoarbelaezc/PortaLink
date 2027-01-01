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
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  SQL_PRACTICE_PRESETS,
  SqlExecutionResult,
  SqlLabData,
  SqlPipelineStep,
  SqlPracticePreset,
  SqlResultRow,
  SqlTableData,
  SqlValue,
  cloneSqlLabData,
  createDefaultSqlLabData,
  executeSqlLab
} from '../sql-lab.utils';

const JOIN_GROUP_COLORS = [
  { border: '#2563eb', bgLight: 'rgba(37, 99, 235, 0.08)', bgDark: 'rgba(59, 130, 246, 0.16)' },
  { border: '#059669', bgLight: 'rgba(5, 150, 105, 0.08)', bgDark: 'rgba(16, 185, 129, 0.16)' },
  { border: '#7c3aed', bgLight: 'rgba(124, 58, 237, 0.08)', bgDark: 'rgba(139, 92, 246, 0.16)' },
  { border: '#d97706', bgLight: 'rgba(217, 119, 6, 0.09)', bgDark: 'rgba(245, 158, 11, 0.16)' },
  { border: '#e11d48', bgLight: 'rgba(225, 29, 72, 0.08)', bgDark: 'rgba(244, 63, 94, 0.16)' },
  { border: '#0891b2', bgLight: 'rgba(8, 145, 178, 0.08)', bgDark: 'rgba(6, 182, 212, 0.16)' }
];

@Component({
  selector: 'app-sql-lab-block',
  standalone: true,
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #shellEl
      [ngClass]="isFullscreen ? 'fixed inset-0 z-[99999] p-3 sm:p-5 bg-black/55 backdrop-blur-xs flex' : 'relative w-full'"
      (click)="$event.stopPropagation()">

      <div
        class="sql-shell border transition-all duration-200 overflow-hidden flex flex-col w-full"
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
              class="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 font-mono text-[10px] font-extrabold"
              [ngClass]="theme === 'dark' ? 'bg-white/[0.05] border-white/[0.1] text-white' : 'bg-white border-neutral-200 text-neutral-900'">
              SQL
            </span>
            <input
              type="text"
              [ngModel]="model.title"
              (ngModelChange)="onTitleChange($event)"
              placeholder="Entrenador SQL"
              class="bg-transparent border-0 outline-none text-xs sm:text-[13px] font-headline font-bold tracking-tight w-40 sm:w-56 truncate"
              [ngClass]="theme === 'dark' ? 'text-white placeholder:text-neutral-500' : 'text-neutral-950 placeholder:text-neutral-400'" />
            <span
              *ngIf="execResult?.ok"
              class="hidden sm:inline-flex text-[10px] font-mono px-2 py-0.5 rounded-md border"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] text-neutral-400' : 'border-neutral-200 text-neutral-500'">
              {{ execResult!.tables.length }} tablas · {{ execResult!.rows.length }} filas · {{ execResult!.durationMs }}ms
            </span>
          </div>

          <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
            <!-- Presets rápidos en modo inline -->
            <ng-container *ngIf="!isFullscreen">
              <button
                *ngFor="let preset of presets"
                type="button"
                (click)="loadPreset(preset)"
                class="hidden md:inline-flex h-7 px-2 rounded-lg border text-[10.5px] font-headline font-semibold cursor-pointer transition-colors"
                [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.09] text-neutral-300' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
                {{ preset.label }}
              </button>
              <button
                type="button"
                (click)="showSchemaInline = !showSchemaInline"
                class="h-7 px-2.5 rounded-lg border text-[10.5px] font-mono font-semibold cursor-pointer transition-colors"
                [ngClass]="showSchemaInline
                  ? (theme === 'dark' ? 'bg-white text-black border-white' : 'bg-neutral-900 text-white border-neutral-900 force-white')
                  : (theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] text-neutral-200' : 'border-neutral-200 bg-white text-neutral-700')">
                {{ showSchemaInline ? 'Ocultar CREATE/INSERT' : 'CREATE / INSERT' }}
              </button>
            </ng-container>

            <button
              type="button"
              (click)="runQuery()"
              title="Ejecutar consulta (Ctrl+Enter)"
              class="h-7 px-3 rounded-lg text-[11px] font-headline font-bold inline-flex items-center gap-1.5 cursor-pointer border-0 transition-transform active:scale-95 force-white"
              style="background-color: #09090b; color: #ffffff !important;">
              <svg class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
              <span style="color: #ffffff !important;">Ejecutar</span>
            </button>

            <button
              type="button"
              (click)="toggleFullscreen()"
              [title]="isFullscreen ? 'Salir de pantalla completa' : 'Expandir laboratorio SQL'"
              class="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer"
              [ngClass]="theme === 'dark' ? 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-neutral-200' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
              <svg *ngIf="!isFullscreen" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" /></svg>
              <svg *ngIf="isFullscreen" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25" /></svg>
            </button>
          </div>
        </div>

        <!-- ═══════════════ CUERPO PRINCIPAL ═══════════════ -->
        <div class="flex flex-1 min-h-0 overflow-hidden">

          <!-- PANEL IZQUIERDO NEGRO (PANTALLA COMPLETA): CREATE TABLE + INSERT + PRESETS -->
          <aside
            *ngIf="isFullscreen"
            class="w-72 sm:w-80 lg:w-96 border-r border-white/[0.1] p-4 flex flex-col gap-3 overflow-y-auto shrink-0 force-white"
            style="background-color: #0a0a0a; color: #ffffff !important;">

            <div class="space-y-2 pb-2.5 border-b border-white/[0.1]">
              <p class="text-[10px] font-mono uppercase tracking-[0.16em] m-0" style="color: #a1a1aa !important;">
                Datasets de Entrenamiento
              </p>
              <div class="grid grid-cols-3 gap-1.5">
                <button
                  *ngFor="let preset of presets"
                  type="button"
                  (click)="loadPreset(preset)"
                  class="h-7 px-2 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-[11px] font-semibold cursor-pointer truncate"
                  style="background-color: #141418; color: #ffffff !important;">
                  {{ preset.label }}
                </button>
              </div>
            </div>

            <div class="flex-1 flex flex-col min-h-[220px] gap-1.5">
              <div class="flex items-center justify-between">
                <label class="text-[10px] font-mono uppercase tracking-[0.14em]" style="color: #a1a1aa !important;">
                  CREATE TABLE &amp; INSERT INTO
                </label>
                <button type="button" (click)="runQuery()"
                  class="px-2 py-0.5 rounded-md border border-white/[0.16] text-[10px] font-mono font-semibold cursor-pointer hover:bg-white/[0.1]"
                  style="background-color: #141418; color: #ffffff !important;">
                  Aplicar
                </button>
              </div>
              <textarea
                [ngModel]="model.schemaSql"
                (ngModelChange)="onSchemaChange($event)"
                (keydown)="onSqlKeydown($event)"
                spellcheck="false"
                class="flex-1 w-full p-3 rounded-xl border border-white/[0.12] font-mono text-[11.5px] leading-relaxed outline-none resize-none"
                style="background-color: #111115 !important; color: #f4f4f5 !important;"></textarea>
            </div>

            <div class="space-y-1.5 pt-2 border-t border-white/[0.1]">
              <p class="text-[10px] font-mono uppercase tracking-[0.14em] m-0" style="color: #a1a1aa !important;">
                Consultas de Práctica
              </p>
              <div class="flex flex-wrap gap-1.5">
                <button
                  *ngFor="let q of activePresetQueries"
                  type="button"
                  (click)="applyPracticeQuery(q.sql)"
                  class="px-2.5 py-1 rounded-lg border border-white/[0.12] hover:bg-[#1e1e24] text-[11px] font-mono cursor-pointer"
                  style="background-color: #141418; color: #e4e4e7 !important;">
                  {{ q.label }}
                </button>
              </div>
            </div>
          </aside>

          <!-- ZONA CENTRAL VISUAL (BLANCO PURO EN PANTALLA COMPLETA) -->
          <div
            class="flex-1 min-w-0 overflow-y-auto p-3.5 sm:p-5 space-y-4"
            [style.backgroundColor]="workspaceTheme === 'dark' ? '#09090b' : '#ffffff'"
            [ngClass]="workspaceTheme === 'dark' ? 'text-neutral-100' : 'text-neutral-900'">

            <!-- Editor DDL/DML desplegable en modo inline -->
            <div *ngIf="!isFullscreen && showSchemaInline"
                 class="rounded-xl border p-3 space-y-2"
                 [ngClass]="workspaceTheme === 'dark' ? 'bg-[#121216] border-white/[0.1]' : 'bg-neutral-50 border-neutral-200'">
              <div class="flex items-center justify-between">
                <span class="text-[10.5px] font-mono font-bold uppercase tracking-wider opacity-65">CREATE TABLE &amp; INSERT INTO</span>
                <button type="button" (click)="runQuery()"
                  class="h-6 px-2.5 rounded-md text-[10.5px] font-semibold cursor-pointer border-0 force-white"
                  style="background-color: #09090b; color: #ffffff !important;">Actualizar tablas</button>
              </div>
              <textarea
                [ngModel]="model.schemaSql"
                (ngModelChange)="onSchemaChange($event)"
                (keydown)="onSqlKeydown($event)"
                rows="8"
                spellcheck="false"
                class="w-full p-2.5 rounded-lg border font-mono text-xs leading-relaxed outline-none resize-y"
                [ngClass]="workspaceTheme === 'dark' ? 'bg-[#0a0a0c] border-white/[0.1] text-neutral-100' : 'bg-white border-neutral-200 text-neutral-900'"></textarea>
            </div>

            <!-- 1. TABLAS GRÁFICAS GENERADAS DESDE CREATE TABLE + INSERT INTO -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10.5px] font-mono font-bold uppercase tracking-[0.14em] opacity-60">
                  Tablas de Base de Datos ({{ execResult?.tables?.length || 0 }})
                </span>
                <span *ngIf="execResult?.hasJoin" class="text-[10.5px] font-mono opacity-70">
                  Colores iguales = filas emparejadas en el JOIN · Pasa el cursor sobre el resultado
                </span>
              </div>

              <div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                <div
                  *ngFor="let table of (execResult?.tables || [])"
                  class="rounded-xl border overflow-hidden transition-all"
                  [ngClass]="workspaceTheme === 'dark' ? 'bg-[#121216] border-white/[0.1]' : 'bg-white border-neutral-200/90 shadow-2xs'">

                  <!-- Cabecera de tabla gráfica -->
                  <div class="px-3 py-2 border-b flex items-center justify-between gap-2"
                       [ngClass]="workspaceTheme === 'dark' ? 'bg-[#17171c] border-white/[0.08]' : 'bg-neutral-50 border-neutral-200/80'">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="w-2 h-2 rounded-full shrink-0"
                            [ngClass]="isTableInvolved(table.name) ? 'bg-emerald-500' : 'bg-neutral-400/50'"></span>
                      <span class="text-xs font-headline font-bold truncate">{{ table.name }}</span>
                    </div>
                    <span class="text-[10px] font-mono opacity-60 shrink-0">{{ table.rows.length }} filas</span>
                  </div>

                  <!-- Filas de la tabla gráfica -->
                  <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-[11.5px]">
                      <thead>
                        <tr class="border-b" [ngClass]="workspaceTheme === 'dark' ? 'border-white/[0.07] bg-white/[0.02]' : 'border-neutral-100 bg-neutral-50/50'">
                          <th *ngFor="let col of table.columns" class="px-2.5 py-1.5 font-mono font-semibold whitespace-nowrap">
                            <span *ngIf="col.pk" class="text-[9px] font-extrabold px-1 py-0.5 rounded mr-1 bg-amber-500/15 text-amber-600 dark:text-amber-400">PK</span>
                            <span *ngIf="col.fk && !col.pk" class="text-[9px] font-extrabold px-1 py-0.5 rounded mr-1 bg-violet-500/15 text-violet-600 dark:text-violet-400">FK</span>
                            <span>{{ col.name }}</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          *ngFor="let row of table.rows; let rIdx = index"
                          class="border-b last:border-b-0 transition-all duration-150"
                          [ngClass]="[
                            workspaceTheme === 'dark' ? 'border-white/[0.05]' : 'border-neutral-100',
                            isSourceRowDimmed(table.name, rIdx) ? 'opacity-40' : '',
                            isSourceRowHovered(table.name, rIdx) ? 'ring-2 ring-inset ring-neutral-900 dark:ring-white font-semibold' : ''
                          ]"
                          [style.borderLeft]="getSourceRowBorder(table.name, rIdx)"
                          [style.backgroundColor]="getSourceRowBg(table.name, rIdx)">
                          <td *ngFor="let col of table.columns" class="px-2.5 py-1.5 font-mono whitespace-nowrap">
                            <span *ngIf="row[col.name] === null"
                                  class="text-[9.5px] px-1.5 py-0.5 rounded border opacity-60"
                                  [ngClass]="workspaceTheme === 'dark' ? 'border-white/[0.12] bg-white/[0.04]' : 'border-neutral-200 bg-neutral-100'">
                              NULL
                            </span>
                            <span *ngIf="row[col.name] !== null">{{ formatCell(row[col.name]) }}</span>
                          </td>
                        </tr>
                        <tr *ngIf="table.rows.length === 0">
                          <td [attr.colspan]="table.columns.length" class="px-3 py-3 text-center text-[11px] opacity-50 font-mono">
                            Sin filas (agrega INSERT INTO)
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <!-- 2. INPUT DE CONSULTA SQL -->
            <div class="rounded-xl border p-3 space-y-2"
                 [ngClass]="workspaceTheme === 'dark' ? 'bg-[#121216] border-white/[0.1]' : 'bg-neutral-50/80 border-neutral-200/90'">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[10.5px] font-mono font-bold uppercase tracking-[0.14em] opacity-65">
                  Consulta SQL (Ctrl + Enter para ejecutar)
                </span>
                <div class="flex flex-wrap items-center gap-1" *ngIf="!isFullscreen">
                  <button
                    *ngFor="let q of activePresetQueries"
                    type="button"
                    (click)="applyPracticeQuery(q.sql)"
                    class="px-2 py-0.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors"
                    [ngClass]="workspaceTheme === 'dark' ? 'border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] text-neutral-300' : 'border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700'">
                    {{ q.label }}
                  </button>
                </div>
              </div>
              <textarea
                [ngModel]="model.querySql"
                (ngModelChange)="onQueryChange($event)"
                (keydown)="onSqlKeydown($event)"
                rows="3"
                spellcheck="false"
                placeholder="SELECT u.nombre, p.total FROM usuarios u INNER JOIN pedidos p ON u.id = p.usuario_id;"
                class="w-full p-2.5 rounded-lg border font-mono text-xs sm:text-[13px] leading-relaxed outline-none resize-y"
                [ngClass]="workspaceTheme === 'dark' ? 'bg-[#09090b] border-white/[0.12] text-white' : 'bg-white border-neutral-200 text-neutral-950'"></textarea>
            </div>

            <!-- ERROR SQL -->
            <div *ngIf="execResult && !execResult.ok"
                 class="rounded-xl border px-3.5 py-2.5 text-xs font-mono"
                 [ngClass]="workspaceTheme === 'dark' ? 'bg-red-950/30 border-red-500/35 text-red-300' : 'bg-red-50 border-red-200 text-red-700'">
              {{ execResult.error }}
            </div>

            <!-- 3. PIPELINE PASO A PASO + TABLA DE RESULTADOS -->
            <div *ngIf="execResult?.ok" class="space-y-2.5">
              <!-- Chips del Pipeline SQL -->
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  *ngFor="let step of execResult!.steps; let sIdx = index"
                  type="button"
                  (click)="activeStepIndex = sIdx"
                  class="px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
                  [ngClass]="selectedStepIndex === sIdx
                    ? (workspaceTheme === 'dark' ? 'bg-white text-black border-white' : 'bg-neutral-950 text-white border-neutral-950 force-white')
                    : (workspaceTheme === 'dark' ? 'border-white/[0.1] bg-white/[0.03] text-neutral-300 hover:bg-white/[0.08]' : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100')">
                  <span>{{ step.label }}</span>
                  <span class="text-[9.5px] opacity-70">({{ step.rowCount }})</span>
                </button>
              </div>

              <!-- Tabla del paso seleccionado (por defecto: RESULTADO FINAL) -->
              <div *ngIf="activeStep as step"
                   class="rounded-xl border overflow-hidden"
                   [ngClass]="workspaceTheme === 'dark' ? 'bg-[#121216] border-white/[0.1]' : 'bg-white border-neutral-200/90 shadow-2xs'">
                <div class="px-3 py-2 border-b flex items-center justify-between gap-2"
                     [ngClass]="workspaceTheme === 'dark' ? 'bg-[#17171c] border-white/[0.08]' : 'bg-neutral-50 border-neutral-200/80'">
                  <span class="text-xs font-headline font-bold">{{ step.label }}</span>
                  <span class="text-[11px] font-mono opacity-65">{{ step.description }}</span>
                </div>

                <div class="overflow-x-auto">
                  <table class="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr class="border-b" [ngClass]="workspaceTheme === 'dark' ? 'border-white/[0.08] bg-white/[0.02]' : 'border-neutral-200/70 bg-neutral-50/50'">
                        <th class="px-2.5 py-2 font-mono text-[10px] opacity-45 w-8">#</th>
                        <th *ngFor="let col of step.columns" class="px-3 py-2 font-mono font-bold whitespace-nowrap">
                          {{ col }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        *ngFor="let row of step.rows; let idx = index"
                        (mouseenter)="hoveredResultRow = row"
                        (mouseleave)="hoveredResultRow = null"
                        class="border-b last:border-b-0 transition-colors cursor-default"
                        [ngClass]="workspaceTheme === 'dark' ? 'border-white/[0.05] hover:bg-white/[0.05]' : 'border-neutral-100 hover:bg-neutral-50'"
                        [style.borderLeft]="getResultRowBorder(row)">
                        <td class="px-2.5 py-2 font-mono text-[10px] opacity-45">{{ idx + 1 }}</td>
                        <td *ngFor="let col of step.columns" class="px-3 py-2 font-mono whitespace-nowrap">
                          <span *ngIf="row.values[col] === null"
                                class="text-[10px] font-bold px-1.5 py-0.5 rounded border"
                                [ngClass]="workspaceTheme === 'dark' ? 'border-amber-500/35 bg-amber-500/10 text-amber-300' : 'border-amber-300 bg-amber-50 text-amber-800'">
                            NULL
                          </span>
                          <span *ngIf="row.values[col] !== null">{{ formatCell(row.values[col]) }}</span>
                        </td>
                      </tr>
                      <tr *ngIf="step.rows.length === 0">
                        <td [attr.colspan]="step.columns.length + 1" class="px-4 py-5 text-center text-xs font-mono opacity-55">
                          La consulta no devolvió filas.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  `
})
export class SqlLabBlockComponent implements OnInit, OnChanges, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private hostEl = inject(ElementRef<HTMLElement>);

  @Input() lab: SqlLabData | null = null;
  @Input() theme: 'light' | 'dark' = 'light';
  @Output() labChange = new EventEmitter<SqlLabData>();

  @ViewChild('shellEl') shellEl?: ElementRef<HTMLDivElement>;

  readonly presets = SQL_PRACTICE_PRESETS;
  activePresetKey = 'ecommerce';

  model: SqlLabData = createDefaultSqlLabData();
  execResult: SqlExecutionResult | null = null;
  activeStepIndex: number | null = null;
  hoveredResultRow: SqlResultRow | null = null;

  isFullscreen = false;
  showSchemaInline = false;

  ngOnInit(): void {
    this.runQuery(false);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['lab'] && this.lab) {
      this.model = cloneSqlLabData(this.lab);
      this.runQuery(false);
    }
  }

  ngOnDestroy(): void {
    this.restoreShellFromBody();
  }

  get workspaceTheme(): 'light' | 'dark' {
    return this.isFullscreen ? 'light' : this.theme;
  }

  get activePresetQueries(): { label: string; sql: string }[] {
    const preset = this.presets.find(p => p.key === this.activePresetKey) || this.presets[0];
    return preset.queries;
  }

  get selectedStepIndex(): number {
    const steps = this.execResult?.steps || [];
    if (steps.length === 0) return 0;
    if (this.activeStepIndex === null || this.activeStepIndex >= steps.length) {
      return steps.length - 1;
    }
    return this.activeStepIndex;
  }

  get activeStep(): SqlPipelineStep | null {
    const steps = this.execResult?.steps || [];
    return steps[this.selectedStepIndex] || null;
  }

  onTitleChange(title: string): void {
    this.model.title = title;
    this.emitChange();
  }

  onSchemaChange(sql: string): void {
    this.model.schemaSql = sql;
    this.emitChange();
  }

  onQueryChange(sql: string): void {
    this.model.querySql = sql;
    this.emitChange();
  }

  onSqlKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      this.runQuery();
    }
  }

  loadPreset(preset: SqlPracticePreset): void {
    this.activePresetKey = preset.key;
    this.model = {
      v: 1,
      title: preset.title,
      schemaSql: preset.schemaSql,
      querySql: preset.queries[0].sql
    };
    this.runQuery(true);
  }

  applyPracticeQuery(sql: string): void {
    this.model.querySql = sql;
    this.runQuery(true);
  }

  runQuery(emit = true): void {
    this.execResult = executeSqlLab(this.model.schemaSql, this.model.querySql);
    this.activeStepIndex = this.execResult.steps.length ? this.execResult.steps.length - 1 : null;
    this.hoveredResultRow = null;
    if (emit) this.emitChange();
    this.cdr.markForCheck();
  }

  private emitChange(): void {
    this.labChange.emit(cloneSqlLabData(this.model));
    this.cdr.markForCheck();
  }

  // ══════════════════ VISUALIZACIÓN DE JOINS ══════════════════
  isTableInvolved(tableName: string): boolean {
    return Boolean(this.execResult?.involvedTables.includes(tableName));
  }

  private getSourceRowGroup(tableName: string, rowIdx: number): number | undefined {
    return this.execResult?.tableRowHighlights?.[tableName]?.[rowIdx];
  }

  isSourceRowDimmed(tableName: string, rowIdx: number): boolean {
    if (!this.execResult?.hasJoin || !this.isTableInvolved(tableName)) return false;
    return this.getSourceRowGroup(tableName, rowIdx) === undefined;
  }

  isSourceRowHovered(tableName: string, rowIdx: number): boolean {
    if (!this.hoveredResultRow) return false;
    return this.hoveredResultRow.sources[tableName] === rowIdx;
  }

  getSourceRowBorder(tableName: string, rowIdx: number): string | null {
    if (!this.execResult?.hasJoin) return null;
    const g = this.getSourceRowGroup(tableName, rowIdx);
    if (g === undefined) return '3px solid transparent';
    if (g === -1) return '3px solid #f59e0b';
    return `3px solid ${JOIN_GROUP_COLORS[g % JOIN_GROUP_COLORS.length].border}`;
  }

  getSourceRowBg(tableName: string, rowIdx: number): string | null {
    if (!this.execResult?.hasJoin) return null;
    const g = this.getSourceRowGroup(tableName, rowIdx);
    if (g === undefined) return null;
    if (g === -1) return this.workspaceTheme === 'dark' ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.08)';
    const pal = JOIN_GROUP_COLORS[g % JOIN_GROUP_COLORS.length];
    return this.workspaceTheme === 'dark' ? pal.bgDark : pal.bgLight;
  }

  getResultRowBorder(row: SqlResultRow): string | null {
    if (!this.execResult?.hasJoin) return null;
    if (row.joinGroup === null) return null;
    if (row.joinGroup === -1) return '3px solid #f59e0b';
    return `3px solid ${JOIN_GROUP_COLORS[row.joinGroup % JOIN_GROUP_COLORS.length].border}`;
  }

  formatCell(value: SqlValue): string {
    if (value === null || value === undefined) return 'NULL';
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    return String(value);
  }

  // ══════════════════ PANTALLA COMPLETA REAL ══════════════════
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
  }

  private restoreShellFromBody(): void {
    if (typeof document === 'undefined') return;
    const shell = this.shellEl?.nativeElement;
    if (shell && shell.parentNode === document.body) {
      this.hostEl.nativeElement.appendChild(shell);
    }
    document.body.style.overflow = '';
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.isFullscreen) {
      this.toggleFullscreen();
    }
  }
}
