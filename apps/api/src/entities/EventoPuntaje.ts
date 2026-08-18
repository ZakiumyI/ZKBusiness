import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'evento_puntaje' })
export class EventoPuntaje {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'text' })
  tipo!: 'conexion' | 'lectura' | 'venta' | 'mision';

  @Column({ type: 'numeric', precision: 12, scale: 4 })
  puntos!: string;

  @Column({ type: 'text', nullable: true })
  detalle!: string | null;

  @Column({ type: 'date' })
  fecha!: string;
}
