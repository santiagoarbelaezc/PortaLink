import { Component, OnInit, OnDestroy, AfterViewInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import * as AOS from 'aos';
import { ContactComponent } from '../../components/contact/contact.component';
import { FooterComponent } from '../../components/footer/footer.component';
import { PortfolioConfigService } from '../../services/portfolio-config.service';
import { ImageOptimizerService } from '../../services/image-optimizer.service';

export interface ProjectItem {
  id: string;
  title: string;
  category: string;
  description: string;
  image: string;
  liveUrl?: string;
  githubUrl?: string;
  detailUrl?: string;
}

export interface ExperienceItem {
  role: string;
  subtitle: string;
  period: string;
  duration: string;
  location: string;
  modality: string;
  companies: string[];
  highlights: string[];
  stack: string[];
  current?: boolean;
}

export interface CertificationItem {
  title: string;
  issuer: string;
  completedDate: string;
  credentialId: string;
  verificationUrl: string;
}

export interface TechCategory {
  title: string;
  subtitle: string;
  iconSvg: string;
  tags: string[];
  iconsUrl: string;
  externalLink?: string;
  spanTwo?: boolean;
}

@Component({
  selector: 'app-cv-web',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    ContactComponent,
    FooterComponent
  ],
  templateUrl: './cv-web.component.html',
  styleUrls: ['./cv-web.component.css']
})
export class CvWebComponent implements OnInit, AfterViewInit, OnDestroy {
  portfolioConfigService = inject(PortfolioConfigService);
  private imageOptimizer = inject(ImageOptimizerService);

  // Profile (misma imagen principal que el componente Links)
  fullName = 'Santiago Arbeláez Contreras';
  residence = 'Medellín, Antioquia';
  rawProfileImage = 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786975015/principal_bunphx.jpg';
  cvDownloadPath = 'assets/documents/Santiago_Arbelaez_Contreras_CV2026-12.pdf';
  cvDownloadFilename = 'Santiago_Arbelaez_Contreras_CV2026-12.pdf';
  imageError = false;

  getProfileImage(): string {
    const rawUrl = this.portfolioConfigService.data()?.links?.avatarImage || this.rawProfileImage;
    return this.imageOptimizer.getCachedOrOriginal(rawUrl, 950, 0.75);
  }

  get profileImage(): string {
    return this.getProfileImage();
  }

  // Credential copied toast
  copiedId: string | null = null;
  copiedToast = false;

  // ══════════════════ CARRUSEL DE PROYECTOS (SCROLL MOUSE & DRAG) ══════════════════
  activeProjectIndex = 0;
  private isWheeling = false;
  isDragging = false;
  private dragStartX = 0;
  private dragDeltaX = 0;

  projects: ProjectItem[] = [
    {
      id: 'camascotas',
      title: 'CamasCotas',
      category: 'E-Commerce · Full-Stack',
      description: 'E-commerce completo de muebles y accesorios para mascotas con catálogo interactivo, carrito, panel de administración y diseño responsive.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786973369/proyecto-camascotas_qcmstp.png',
      liveUrl: 'https://camascotas.com/',
      detailUrl: '/proyecto/camascotas'
    },
    {
      id: 'catalogodigital',
      title: 'Catálogo Digital Plaxtilíneas',
      category: 'Plataforma IA · Inventario',
      description: 'Plataforma de catálogo digital con IA integrada. Gestión de productos, inventario multi-línea y reportes analíticos automáticos.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786974186/proyecto-catalogodigital_obh8fu.png',
      liveUrl: 'https://catalogoplaxtilineas.com/catalogo',
      detailUrl: '/proyecto/catalogodigital'
    },
    {
      id: 'districol',
      title: 'Colchones Districol',
      category: 'E-Commerce · Catálogo Live',
      description: 'E-commerce de colchones y descanso con catálogo completo, ficha técnica de producto, consulta directa por WhatsApp e integración con inventario en vivo.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786973662/proyecto-colchonesdistricol_wlk93j.png',
      liveUrl: 'https://colchonesdistricol.com/',
      detailUrl: '/proyecto/districol'
    },
    {
      id: 'sysmicon',
      title: 'Sysmicon',
      category: 'Ingeniería · Dashboard',
      description: 'Plataforma directiva con dashboard de cotizaciones, diseños CAD, galería visual inmersiva y comunidad de profesionales.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786973770/proyecto-sysmiconarquitectura_jxfoju.png',
      liveUrl: 'https://sysmicon.com/',
      detailUrl: '/proyecto/sysmicon'
    },
    {
      id: 'espumasyplasticos',
      title: 'Espumas y Plásticos',
      category: 'Industrial · E-Commerce',
      description: 'Plataforma de comercio electrónico e industrial para soluciones integrales en espumas, plásticos y materiales sintéticos.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786974630/espumas-principal_dzeur0.jpg',
      liveUrl: 'https://espumasyplasticos.com/',
      detailUrl: '/proyecto/espumasyplasticos'
    },
    {
      id: 'plaxtilineas',
      title: 'Plaxtilíneas',
      category: 'Portal Corporativo',
      description: 'Portal institucional e industrial para la exhibición y cotización de líneas de bolsas, empaques y plásticos biodegradables.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786974786/plaxtilineas_lh6eaz.png',
      liveUrl: 'https://plaxtilineas.com/',
      detailUrl: '/proyecto/plaxtilineas'
    },
    {
      id: 'tiendaintima',
      title: 'Tienda Íntima',
      category: 'E-Commerce · Asistente IA',
      description: 'Comercio electrónico para moda íntima con asistente IA para gestión de productos, análisis de ventas e inventario en tiempo real.',
      image: 'https://res.cloudinary.com/doxdjiyvi/image/upload/v1786973903/proyecto-tiendaintima_oahugr.png',
      liveUrl: 'https://tiendaintima.com/',
      detailUrl: '/proyecto/tiendaintima'
    }
  ];

  // ══════════════════ EXPERIENCIA PROFESIONAL (SOLO FREELANCE) ══════════════════
  experiences: ExperienceItem[] = [
    {
      role: 'Desarrollador Freelance',
      subtitle: 'Desarrollador Independiente · Prestación de Servicios',
      period: '2025 – 2026',
      duration: '1 Año de Experiencia',
      location: 'Medellín, Antioquia',
      modality: 'Remoto · Colombia',
      companies: ['Sysmicon SAS', 'Plaxtilineas SAS', 'Espumas & Plásticos SAS'],
      highlights: [
        'Desarrollo, mantenimiento y soporte de aplicaciones web Full-Stack con Angular, PHP/Laravel, Java, Node.js y MySQL.',
        'Implementación de servicios en la nube con AWS y Hostinger, diseño de interfaces en Figma e integración de APIs REST.',
        'Automatización de despliegues CI/CD con GitHub Actions, atención de incidencias y mejora continua de sistemas en producción.'
      ],
      stack: ['Laravel 12', 'PHP 8.5', 'Angular 20', 'TypeScript', 'MySQL', 'AWS', 'Hostinger', 'GitHub Actions', 'Figma'],
      current: true
    }
  ];

  // ══════════════════ TECH STACK ══════════════════
  techCategories: TechCategory[] = [
    {
      title: 'Frontend & UI Engineering',
      subtitle: 'Interfaces modernas, responsivas y centradas en el usuario',
      iconSvg: 'frontend',
      tags: ['Angular 20', 'React', 'Vite', 'TypeScript 5.8', 'JavaScript', 'HTML5', 'CSS3'],
      iconsUrl: 'https://skillicons.dev/icons?i=angular,react,vite,ts,js,html,css',
      externalLink: 'https://skillicons.dev',
      spanTwo: true
    },
    {
      title: 'Backend & Databases',
      subtitle: 'APIs REST seguras, arquitectura escalable y bases de datos relacionales',
      iconSvg: 'backend',
      tags: ['PHP 8.5', 'Laravel 12', 'Spring Boot 3+', 'Node.js', 'Python', 'MySQL', 'PostgreSQL'],
      iconsUrl: 'https://skillicons.dev/icons?i=php,laravel,spring,nodejs,py,mysql,postgres',
      externalLink: 'https://skillicons.dev'
    },
    {
      title: 'AI, Machine Learning & Data Science',
      subtitle: 'Modelos, visión computacional e integración de APIs de LLMs',
      iconSvg: 'ai',
      tags: ['Python', 'TensorFlow', 'PyTorch', 'OpenCV', 'Scikit-Learn', 'Pandas', 'NumPy', 'Jupyter'],
      iconsUrl: 'assets/ai-icons.svg',
      spanTwo: true
    },
    {
      title: 'DevOps & Cloud Infrastructure',
      subtitle: 'Despliegue automatizado, contenedores y administración Linux',
      iconSvg: 'devops',
      tags: ['AWS', 'Docker', 'Git', 'GitHub Actions', 'Linux', 'CI/CD'],
      iconsUrl: 'https://skillicons.dev/icons?i=aws,docker,git,githubactions,linux',
      externalLink: 'https://skillicons.dev'
    },
    {
      title: 'UX/UI, Mobile & Productividad',
      subtitle: 'Diseño de interfaces, desarrollo móvil y flujo de trabajo ágil',
      iconSvg: 'tools',
      tags: ['Figma', 'Kotlin', 'Android Studio', 'VS Code', 'Postman', 'GitHub', 'Jira'],
      iconsUrl: 'https://skillicons.dev/icons?i=figma,kotlin,androidstudio,vscode,postman,github',
      externalLink: 'https://skillicons.dev',
      spanTwo: true
    }
  ];

  // ══════════════════ CERTIFICACIONES FREECODECAMP ══════════════════
  certifications: CertificationItem[] = [
    {
      title: 'Back End Development and APIs',
      issuer: 'freeCodeCamp',
      completedDate: 'Junio 2025',
      credentialId: 'santiagoarbelaezc-bedaa',
      verificationUrl: 'https://www.freecodecamp.org/certification/santiagoarbelaezc/back-end-development-and-apis'
    },
    {
      title: 'JavaScript Algorithms and Data Structures',
      issuer: 'freeCodeCamp',
      completedDate: 'Junio 2025',
      credentialId: 'santiagoarbelaezc-jaads',
      verificationUrl: 'https://www.freecodecamp.org/certification/santiagoarbelaezc/javascript-algorithms-and-data-structures-v8'
    },
    {
      title: 'Scientific Computing with Python',
      issuer: 'freeCodeCamp',
      completedDate: 'Junio 2025',
      credentialId: 'santiagoarbelaezc-scwp',
      verificationUrl: 'https://www.freecodecamp.org/certification/santiagoarbelaezc/scientific-computing-with-python-v7'
    }
  ];

  ngOnInit(): void { }

  ngAfterViewInit(): void {
    if (typeof window !== 'undefined') {
      AOS.init({
        duration: 750,
        easing: 'ease-out-cubic',
        once: true,
        offset: 40
      });
      setTimeout(() => AOS.refresh(), 300);
    }
  }

  ngOnDestroy(): void { }

  // ══════════════════ CONTROLES DEL CARRUSEL ══════════════════
  get cardCount(): number {
    return this.projects.length;
  }

  get formattedActiveIndex(): string {
    return String(this.activeProjectIndex + 1).padStart(2, '0');
  }

  get formattedTotalProjects(): string {
    return String(this.projects.length).padStart(2, '0');
  }

  nextProject(): void {
    if (this.activeProjectIndex < this.projects.length - 1) {
      this.activeProjectIndex++;
    } else {
      this.activeProjectIndex = 0;
    }
  }

  prevProject(): void {
    if (this.activeProjectIndex > 0) {
      this.activeProjectIndex--;
    } else {
      this.activeProjectIndex = this.projects.length - 1;
    }
  }

  selectProject(index: number): void {
    this.activeProjectIndex = index;
  }

  onWheel(event: WheelEvent): void {
    if (Math.abs(event.deltaY) >= Math.abs(event.deltaX)) {
      return;
    }

    if (Math.abs(event.deltaX) < 15 || this.isWheeling) return;

    if (event.deltaX > 20 && this.activeProjectIndex < this.projects.length - 1) {
      event.preventDefault();
      this.isWheeling = true;
      this.nextProject();
      setTimeout(() => { this.isWheeling = false; }, 320);
    } else if (event.deltaX < -20 && this.activeProjectIndex > 0) {
      event.preventDefault();
      this.isWheeling = true;
      this.prevProject();
      setTimeout(() => { this.isWheeling = false; }, 320);
    }
  }

  onMouseDown(e: MouseEvent): void {
    if ((e.target as HTMLElement)?.closest('a, button')) return;
    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragDeltaX = 0;
  }

  onMouseMove(e: MouseEvent): void {
    if (!this.isDragging) return;
    this.dragDeltaX = e.clientX - this.dragStartX;
  }

  onMouseUp(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.dragDeltaX < -45) {
      this.nextProject();
    } else if (this.dragDeltaX > 45) {
      this.prevProject();
    }
    this.dragDeltaX = 0;
  }

  private touchStartX = 0;
  onTouchStart(e: TouchEvent): void {
    this.touchStartX = e.touches[0].clientX;
  }

  onTouchEnd(e: TouchEvent): void {
    const diff = e.changedTouches[0].clientX - this.touchStartX;
    if (Math.abs(diff) > 40) {
      if (diff < 0) {
        this.nextProject();
      } else {
        this.prevProject();
      }
    }
  }

  // ══════════════════ CLIPBOARD DE CERTIFICACIONES ══════════════════
  copyCredentialId(id: string): void {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(id).then(() => {
        this.copiedId = id;
        this.copiedToast = true;
        setTimeout(() => {
          this.copiedToast = false;
          this.copiedId = null;
        }, 2800);
      });
    }
  }

  onImageError(): void {
    this.imageError = true;
  }

  scrollTo(id: string): void {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
