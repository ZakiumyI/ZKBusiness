import { Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'follow_rubro' })
export class FollowRubro {
  @PrimaryColumn({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @PrimaryColumn({ type: 'text' })
  sector!: string;
}
