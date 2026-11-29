import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('SiteSettings')
export class SiteSetting {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100, unique: true })
  settingKey: string;

  @Column({ type: 'nvarchar', length: 'MAX' })
  valueJson: string;

  @UpdateDateColumn({ type: 'datetime2' })
  updatedAt: Date;
}
