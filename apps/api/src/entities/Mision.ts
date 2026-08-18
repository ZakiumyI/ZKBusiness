import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'mision' })
export class Mision {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text' })
  clave!: string;

  @Column({ type: 'text' })
  titulo!: string;

  @Column({ type: 'text', nullable: true })
  descripcion!: string | null;

  @Column({ type: 'text' })
  tipo!: 'fija' | 'semanal' | 'temporal';

  @Column({ type: 'text' })
  metrica!: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  objetivo!: string;

  @Column({ name: 'recompensa_exp', type: 'numeric', precision: 10, scale: 2 })
  recompensaExp!: string;

  @Column({ type: 'text' })
  ventana!: 'total' | 'semana' | 'temporada';

  @Column({ type: 'date', nullable: true })
  inicio!: string | null;

  @Column({ type: 'date', nullable: true })
  fin!: string | null;

  @Column({ type: 'boolean', default: true })
  activa!: boolean;

  @Column({ type: 'text', nullable: true })
  categoria!: string | null;

  @Column({ type: 'int', default: 0 })
  orden!: number;
  @Column({ type: 'text', nullable: true })
  subtitulo!: string | null;

  @Column({ type: 'text', nullable: true })
  modo!: string | null;

  @Column({ type: 'text', nullable: true })
  icono!: string | null;

  @Column({ name: 'recompensa_impulsos', type: 'numeric', precision: 10, scale: 2, default: 0 })
  recompensaImpulsos!: string;

  @Column({ name: 'recompensa_habilidad', type: 'numeric', precision: 10, scale: 2, default: 0 })
  recompensaHabilidad!: string;

  @Column({ type: 'int', default: 1 })
  nivel!: number;

  @Column({ type: 'text', nullable: true })
  base!: string | null;
}
