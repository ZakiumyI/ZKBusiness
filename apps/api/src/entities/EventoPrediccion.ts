import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'evento_prediccion' })
export class EventoPrediccion {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'evento_id', type: 'bigint' })
  eventoId!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'jsonb' })
  datos!: Record<string, unknown>;

  @Column({ type: 'numeric', precision: 18, scale: 4, nullable: true })
  puntaje!: string | null;
}
