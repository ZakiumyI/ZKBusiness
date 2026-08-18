import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'noticia_guardada' })
export class NoticiaGuardada {
  @PrimaryColumn({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @PrimaryColumn({ name: 'noticia_id', type: 'bigint' })
  noticiaId!: string;

  @Column({ name: 'carpeta_id', type: 'bigint', nullable: true })
  carpetaId!: string | null;
}
