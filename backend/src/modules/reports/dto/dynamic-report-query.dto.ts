import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  DYNAMIC_GROUP_BY,
  DYNAMIC_METRICS,
  DYNAMIC_OPERATORS,
  DYNAMIC_SOURCES,
  DYNAMIC_VISUALIZATIONS,
} from '../dynamic-report.catalog';

export class DynamicReportFilterDto {
  @IsString()
  @MaxLength(64)
  field: string;

  @IsIn([...DYNAMIC_OPERATORS])
  operator: (typeof DYNAMIC_OPERATORS)[number];

  @IsOptional()
  value?: unknown;
}

export class DynamicReportQueryDto {
  @IsIn([...DYNAMIC_SOURCES])
  source: (typeof DYNAMIC_SOURCES)[number];

  @IsIn([...DYNAMIC_GROUP_BY])
  groupBy: (typeof DYNAMIC_GROUP_BY)[number];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsIn([...DYNAMIC_METRICS], { each: true })
  metrics: (typeof DYNAMIC_METRICS)[number][];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => DynamicReportFilterDto)
  filters?: DynamicReportFilterDto[];

  @IsOptional()
  @IsString()
  @MaxLength(10)
  dateFrom?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  dateTo?: string;

  @IsOptional()
  @IsBoolean()
  compare?: boolean;

  @IsOptional()
  @IsIn([...DYNAMIC_VISUALIZATIONS])
  visualization?: (typeof DYNAMIC_VISUALIZATIONS)[number];
}
