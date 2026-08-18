import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'evento_participacion' })
export class EventoParticipacion {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'evento_id', type: 'bigint' })
  eventoId!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ name: 'cartera_id', type: 'bigint', nullable: true })
  carteraId!: string | null;

  @Column({ name: 'puntaje_final', type: 'numeric', precision: 18, scale: 4, nullable: true })
  puntajeFinal!: string | null;

  @Column({ name: 'posicion_final', type: 'int', nullable: true })
  posicionFinal!: number | null;

  @Column({ type: 'boolean', default: false })
  premiado!: boolean;
}
