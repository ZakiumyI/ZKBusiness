import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn,
} from 'typeorm';
import { Reporte } from './Reporte';

@Entity({ name: 'hecho' })
export class Hecho {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'reporte_id', type: 'bigint' })
  reporteId!: string;

  @ManyToOne(() => Reporte, (r) => r.hechos)
  @JoinColumn({ name: 'reporte_id' })
  reporte!: Reporte;

  @Column({ type: 'text' })
  concepto!: string;

  @Column({ type: 'numeric', precision: 30, scale: 6 })
  valor!: string;

  @Column({ type: 'text' })
  moneda!: string;

  @Column({ type: 'text' })
  procedencia!: string;

  @Column({ name: 'qname_origen', type: 'text', nullable: true })
  qnameOrigen!: string | null;

  @Column({ name: 'periodo_tipo', type: 'text' })
  periodoTipo!: string;

  @Column({ name: 'fecha_inicio', type: 'date', nullable: true })
  fechaInicio!: string | null;

  @Column({ name: 'fecha_fin', type: 'date' })
  fechaFin!: string;
}
