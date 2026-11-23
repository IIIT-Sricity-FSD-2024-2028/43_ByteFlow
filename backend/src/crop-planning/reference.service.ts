import { Injectable, Logger, NotFoundException, OnModuleInit } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import {
  RefCrop,
  RefCropCalendar,
  RefCultivationCost,
  RefDataset,
  RefRotationRule,
  RefSoilRange,
} from "./entities/reference.entities";
import {
  DATASET_VERSION,
  REF_CALENDARS,
  REF_CROPS,
  REF_ROTATION,
  REF_SOIL_RANGES,
  SOURCES,
  VERIFIED,
} from "./reference/reference-data";
import { ImportedData, importHash, readImported } from "./reference/csv-import";

/** Reads the shared agricultural reference tables, and loads them from reference-data.ts. */
@Injectable()
export class ReferenceService implements OnModuleInit {
  private readonly logger = new Logger(ReferenceService.name);

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === "test") return;
    try {
      await this.ensureLoaded();
    } catch (error: any) {
      this.logger.warn(`Crop reference data not loaded: ${error?.message}`);
    }
  }

  /** Built-in version, plus a hash of any rows imported from CSV. */
  static versionOf(imported: ImportedData): string {
    const hash = importHash(imported);
    return hash ? `${DATASET_VERSION}+${hash}` : DATASET_VERSION;
  }

  /** Replaces the reference tables when this build carries a dataset version the database has not seen. */
  async ensureLoaded(imported: ImportedData = readImported()): Promise<{ version: string; loaded: boolean }> {
    const version = ReferenceService.versionOf(imported);
    const known = await this.ds.getRepository(RefDataset).findOne({ where: { version } });
    if (known) return { version, loaded: false };

    await this.ds.transaction(async (m) => {
      await m.query(`DELETE FROM "ref_cultivation_costs"`);
      await m.query(`DELETE FROM "ref_crop_calendars"`);
      await m.query(`DELETE FROM "ref_rotation_rules"`);
      await m.query(`DELETE FROM "ref_soil_ranges"`);
      await m.query(`DELETE FROM "ref_crops"`);

      await m.getRepository(RefCrop).save(
        REF_CROPS.map((c) => {
          const sources: RefCrop["sources"] = [];
          if (c.familySource) sources.push({ field: "family", ...SOURCES[c.familySource] });
          if (c.faoName) sources.push({ field: "duration, water need, growth stages", ...SOURCES.fao });
          const { familySource: _ignored, ...rest } = c;
          return { ...rest, sources, datasetVersion: version };
        }),
      );
      await m.getRepository(RefCropCalendar).save(
        REF_CALENDARS.map(({ source, ...row }) => ({
          ...row,
          sourceTitle: SOURCES[source].title,
          sourceUrl: SOURCES[source].url,
          verifiedOn: VERIFIED,
          datasetVersion: version,
        })),
      );
      await m.getRepository(RefRotationRule).save(
        REF_ROTATION.map(({ source, ...rule }) => ({
          ...rule,
          sourceTitle: SOURCES[source].title,
          sourceUrl: SOURCES[source].url,
          datasetVersion: version,
        })),
      );
      if (imported.crops.length) {
        await m.getRepository(RefCrop).save(
          imported.crops.map(({ sourceTitle, sourceUrl, ...c }) => ({
            ...c,
            nitrogenFixing: c.family === "Leguminosae" || c.family === "Fabaceae" ? true : null,
            stages: [],
            faoName: null,
            sources: [{ field: "imported row", title: sourceTitle, url: sourceUrl }],
            datasetVersion: version,
          })),
        );
      }
      if (imported.calendars.length) {
        await m.getRepository(RefCropCalendar).save(imported.calendars.map((row) => ({ ...row, datasetVersion: version })));
      }
      if (imported.costs.length) {
        await m.getRepository(RefCultivationCost).save(imported.costs.map((row) => ({ ...row, datasetVersion: version })));
      }
      await m.getRepository(RefSoilRange).save(
        REF_SOIL_RANGES.map(({ source, ...range }) => ({
          ...range,
          sourceTitle: SOURCES[source].title,
          sourceUrl: SOURCES[source].url,
          datasetVersion: version,
        })),
      );
      await m.getRepository(RefDataset).save({
        version,
        counts: {
          crops: REF_CROPS.length + imported.crops.length,
          calendars: REF_CALENDARS.length + imported.calendars.length,
          rotationRules: REF_ROTATION.length,
          soilRanges: REF_SOIL_RANGES.length,
          costs: imported.costs.length,
        },
      });
    });
    this.logger.log(`Crop reference dataset ${version} loaded`);
    return { version, loaded: true };
  }

  /** The dataset version in the database (the newest one loaded). */
  async version(): Promise<string> {
    const row = await this.ds.getRepository(RefDataset).find({ order: { loadedAt: "DESC" }, take: 1 });
    return row[0]?.version ?? DATASET_VERSION;
  }

  async meta() {
    const datasets = await this.ds.getRepository(RefDataset).find({ order: { loadedAt: "DESC" } });
    return { version: datasets[0]?.version ?? null, counts: datasets[0]?.counts ?? {}, history: datasets.map((d) => d.version) };
  }

  crops(): Promise<RefCrop[]> {
    return this.ds.getRepository(RefCrop).find({ order: { name: "ASC" } });
  }

  async crop(id: string): Promise<RefCrop> {
    const crop = await this.ds.getRepository(RefCrop).findOne({ where: { id } });
    if (!crop) throw new NotFoundException("That crop is not in the crop catalog.");
    return crop;
  }

  calendars(cropId?: string): Promise<RefCropCalendar[]> {
    return this.ds.getRepository(RefCropCalendar).find({ where: cropId ? { cropId } : {}, order: { id: "ASC" } });
  }

  rotationRules(): Promise<RefRotationRule[]> {
    return this.ds.getRepository(RefRotationRule).find({ order: { id: "ASC" } });
  }

  soilRanges(): Promise<RefSoilRange[]> {
    return this.ds.getRepository(RefSoilRange).find();
  }

  costs(cropId: string): Promise<RefCultivationCost[]> {
    return this.ds.getRepository(RefCultivationCost).find({ where: { cropId } });
  }
}
