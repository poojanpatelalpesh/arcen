/* Domain types shared by the API and the website. */

export type Discipline = 'architecture' | 'interior' | 'planning';
export type ProjectPlate = 'residence' | 'interior' | 'township' | 'tower' | 'landscape' | 'chair';

export interface Service {
  id: number;
  title: string;
  subtitle: string;
  scope: string;
  sortOrder: number;
}

export interface Project {
  id: number;
  code: string;          // e.g. "P—01"
  title: string;
  typology: string;      // RESIDENTIAL, INTERIOR …
  city: string;
  year: string | null;
  discipline: Discipline;
  plate: ProjectPlate;   // procedural drawing used until photography exists
  imageUrl: string | null;
  isPlaceholder: boolean;
  sortOrder: number;
}

export interface TeamMember {
  id: number;
  name: string;
  role: string;
  qualifications: string;
  bio: string[];         // first paragraph shown, the rest behind "Read more"
  portraitUrl: string | null;
  city: string | null;
  sortOrder: number;
}

export interface Studio {
  id: number;
  city: string;
  lat: number;
  lon: number;
  address: string | null;
  mapsUrl: string | null;
  sortOrder: number;
}

export interface SiteContent {
  services: Service[];
  projects: Project[];
  team: TeamMember[];
  studios: Studio[];
  sectors: string[];
}

export interface EnquiryCreated { id: number; receivedAt: string; }
export interface ApiError { error: string; fields?: Record<string, string>; }
