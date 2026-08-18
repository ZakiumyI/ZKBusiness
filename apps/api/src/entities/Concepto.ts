import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'concepto' })
export class Concepto {
  @PrimaryColumn({ type: 'text' })
  clave!: string;

  @Column({ type: 'text' })
  nombre!: string;

  @Column({ type: 'text' })
  categoria!: string;

  @Column({ type: 'text', nullable: true })
  estado!: string | null;

  @Column({ name: 'periodo_tipo', type: 'text', nullable: true })
  periodoTipo!: string | null;

  @Column({ type: 'text', nullable: true })
  familia!: string | null;

  @Column({ type: 'text', nullable: true })
  dependencia!: string | null;
}
