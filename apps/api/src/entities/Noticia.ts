import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'noticia' })
export class Noticia {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'empresa_id', type: 'bigint', nullable: true })
  empresaId!: string | null;

  @Column({ type: 'text' })
  fuente!: string;

  @Column({ type: 'date' })
  fecha!: string;

  @Column({ type: 'text' })
  titulo!: string;

  @Column({ type: 'text' })
  url!: string;

  @Column({ type: 'text', default: 'empresa' })
  categoria!: string;

  @Column({ type: 'text', nullable: true })
  resumen!: string | null;

  @Column({ type: 'text', nullable: true })
  imagen!: string | null;
}
