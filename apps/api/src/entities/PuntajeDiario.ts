import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'puntaje_diario' })
export class PuntajeDiario {
  @PrimaryColumn({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @PrimaryColumn({ type: 'date' })
  fecha!: string;

  @Column({ type: 'numeric', precision: 12, scale: 4 })
  puntos!: string;

  @Column({ name: 'rendimiento_pct', type: 'numeric', precision: 10, scale: 6, nullable: true })
  rendimientoPct!: string | null;
}
