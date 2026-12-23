/* Approved copy from "ARCEN Studio Profile" (Section 02) and the Brand Guide.
   Used to seed the database and as the website's instant first render. */
import type { SiteContent } from './types.js';

export const BRAND = {
  name: 'ARCEN',
  full: 'ARCEN ARCHITECTS',
  tagline: ['DREAM', 'DESIGN', 'DEVELOP'],
  disciplines: ['ARCHITECTURE', 'INTERIOR', 'PLANNING'],
  philosophy: 'Architectural Responses to Context, Environment, and Nature',
  phone: '+91 91571 70007',
  whatsapp: 'https://wa.me/919157170007',
  email: 'arcenarchitects@gmail.com',
  web: 'www.arcenarchitects.com',
  instagram: null as string | null,
  hq: 'A-211, Trogon Two, R. Road, Mehsana, Gujarat, IN 384002',
} as const;

export const DEFAULT_CONTENT: SiteContent = {
  services: [
    ['Architectural Design', 'Full spatial transformation and design development.', 'Site analysis, concept planning, elevation geometry, and detailed working drawings responsive to climate and context.'],
    ['Interior Design', 'Crafting functional, refined, and timeless interior spaces.', 'Spatial planning, lighting layouts, custom joinery detailing, and physical material and finish curation.'],
    ['Urban & Regional Planning', 'Context-driven master planning and public infrastructure strategy.', 'Master planning, technical feasibility reports, transit and site redevelopment, and structured zoning frameworks.'],
    ['Landscape Planning', 'Designing sustainable outdoor environments that connect people with nature.', 'Hardscape and softscape planning integrating architectural geometry, native planting, and regional micro-climate comfort.'],
    ['Product & Furniture Design', 'Bespoke architectural elements and minimalist custom furniture.', 'Detailed design of custom furniture, lighting pieces, and built-in fixtures calibrated to the materiality of each space.'],
    ['3D Visualisation', 'Transforming design into realistic and immersive visual experiences.', 'High-resolution architectural and interior renders that clarify spatial proportions, daylight, and finishes before site execution.'],
    ['Vastu Consultancy', 'Creating harmonious spaces through the principles of Vastu Shastra.', 'Practical directional zoning and spatial alignment integrated seamlessly into contemporary architectural layouts.'],
    ['Consultation & Approvals', 'Structured approval processes from concept to execution.', 'Statutory drawing preparation, regulatory feasibility checks, and local authority submission coordination.'],
    ['Project Management', 'Coordinated site supervision, quality control, and timely project delivery.', 'Chronological civil and interior site oversight, vendor coordination, BOQ review, and milestone tracking.'],
    ['Turnkey Projects', 'Complete design-to-execution solutions under one roof.', 'End-to-end delivery combining architectural design, material procurement, site execution, and final project handover.'],
  ].map(([title, subtitle, scope], i) => ({ id: i + 1, title, subtitle, scope, sortOrder: i + 1 })),

  projects: [
    { code: 'P—01', title: 'Courtyard Residence', typology: 'RESIDENTIAL', city: 'MEHSANA', discipline: 'architecture', plate: 'residence' },
    { code: 'P—02', title: 'Studio Interior', typology: 'INTERIOR', city: 'AHMEDABAD', discipline: 'interior', plate: 'interior' },
    { code: 'P—03', title: 'Township Layout', typology: 'PLANNING', city: 'GANDHINAGAR', discipline: 'planning', plate: 'township' },
    { code: 'P—04', title: 'Commercial Block', typology: 'COMMERCIAL', city: 'MEHSANA', discipline: 'architecture', plate: 'tower' },
    { code: 'P—05', title: 'Landscape Court', typology: 'LANDSCAPE', city: 'JAMNAGAR', discipline: 'planning', plate: 'landscape' },
    { code: 'P—06', title: 'Furniture Series', typology: 'PRODUCT', city: 'AHMEDABAD', discipline: 'interior', plate: 'chair' },
  ].map((p, i) => ({ id: i + 1, year: null, imageUrl: null, isPlaceholder: true, sortOrder: i + 1, ...p })) as SiteContent['projects'],

  team: [
    {
      id: 1, name: 'Ar. Ravi K. Patel', role: 'PRINCIPAL ARCHITECT',
      qualifications: 'DIPLOMA IN ARCH. | B.ARCH | M.PLAN (GOLD MEDALIST)',
      bio: [
        'I am a Gold Medalist and registered architect with COA, IIA, and ITPI, with a strong academic foundation and multidisciplinary expertise in architecture and urban planning. I hold a Diploma in Architecture, a Bachelor of Architecture, and a Master’s in Urban and Regional Planning. As the Principal Architect at ARCEN Architects, I lead the practice with a vision to create thoughtful, functional, and context-responsive spaces.',
        'Across our offices in Mehsana, Gandhinagar, Ahmedabad, and Jamnagar, I bring together design rigor, technical precision, and a comprehensive understanding of the built environment to deliver meaningful architectural experiences.',
        'Architecture is rarely just about building structures; it is about shaping how people experience the world around them. My approach focuses on balancing creativity, functionality, and the unique requirements of every project — transforming ideas through a collaborative process and attention to detail into timeless spaces that enrich everyday life.',
      ],
      portraitUrl: null, city: 'MEHSANA', sortOrder: 1,
    },
    {
      id: 2, name: 'Ar. Shivangi Ravi Patel', role: 'ARCHITECT & PARTNER',
      qualifications: 'B.ARCH | M.PLAN (MASTER OF PLANNING)',
      bio: [
        'I am an Architect and Partner at ARCEN Architects, with a dedicated focus on landscape design, Vastu principles, and spatial planning. Holding a Bachelor of Architecture and a Master of Planning, and registered with COA, ITPI, and IIA, I bring a multidisciplinary perspective to the practice.',
        'My design philosophy is rooted in creating meaningful connections between people, nature, and the built environment — ensuring every space responds thoughtfully to its context and balances functionality, aesthetics, and nature.',
        'With a particular inclination toward nature-inspired design, sustainable practices, and integrating traditional Vastu principles with contemporary architectural thinking, I strive to create spaces that are balanced, purposeful, and enduring.',
      ],
      portraitUrl: null, city: 'MEHSANA', sortOrder: 2,
    },
  ],

  studios: [
    { id: 1, city: 'MEHSANA', lat: 23.588, lon: 72.369, address: 'A-211, Trogon Two, R. Road, Mehsana, Gujarat 384002', mapsUrl: null, sortOrder: 1 },
    { id: 2, city: 'GANDHINAGAR', lat: 23.216, lon: 72.637, address: null, mapsUrl: null, sortOrder: 2 },
    { id: 3, city: 'AHMEDABAD', lat: 23.023, lon: 72.571, address: null, mapsUrl: null, sortOrder: 3 },
    { id: 4, city: 'JAMNAGAR', lat: 22.47, lon: 70.058, address: null, mapsUrl: null, sortOrder: 4 },
  ],

  sectors: ['RESIDENTIAL', 'COMMERCIAL', 'HOSPITALITY', 'INDUSTRIAL', 'INSTITUTIONAL', 'GOVERNMENT'],
};
