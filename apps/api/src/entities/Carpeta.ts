import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'carpeta' })
export class Carpeta {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'text' })
  nombre!: string;
}
