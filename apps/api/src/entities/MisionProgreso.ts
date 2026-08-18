import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'mision_progreso' })
export class MisionProgreso {
  @PrimaryColumn({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @PrimaryColumn({ name: 'mision_id', type: 'bigint' })
  misionId!: string;

  @PrimaryColumn({ type: 'text' })
  periodo!: string;

  @Column({ type: 'boolean', default: false })
  completada!: boolean;

  @Column({ name: 'completada_en', type: 'timestamptz', nullable: true })
  completadaEn!: Date | null;

  @Column({ type: 'boolean', default: false })
  canjeada!: boolean;

  @Column({ name: 'canjeada_en', type: 'timestamptz', nullable: true })
  canjeadaEn!: Date | null;
}
