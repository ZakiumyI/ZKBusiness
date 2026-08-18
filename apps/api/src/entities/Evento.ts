import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'evento' })
export class Evento {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text' })
  clave!: string;

  @Column({ type: 'smallint' })
  tipo!: number;

  @Column({ type: 'text' })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcion!: string | null;

  @Column({ type: 'text', nullable: true })
  historia!: string | null;

  @Column({ type: 'jsonb' })
  config!: Record<string, unknown>;

  @Column({ name: 'fecha_inicio', type: 'date' })
  fechaInicio!: string;

  @Column({ name: 'fecha_cierre', type: 'date' })
  fechaCierre!: string;

  @Column({ name: 'fecha_resultados', type: 'date' })
  fechaResultados!: string;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;
}
