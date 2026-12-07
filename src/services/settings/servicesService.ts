import { connectMongoose } from '@/lib/mongoose';
import ServiceInfoModel, { IServiceType } from '@/models/settings/serviceInfo';

export async function getServiceInfo<T = any>(service: IServiceType, id: string, vendorId: string) {
  await connectMongoose();

  const item = await ServiceInfoModel.findOne({ service, id, vendorId }).lean();

  if (!item) return null;

  return item.data as T;
}

export async function setServiceInfo<T = any>(
  service: IServiceType,
  id: string,
  vendorId: string,
  data: T,
) {
  await connectMongoose();
  // A read-then-create sequence loses concurrent credential writes and can
  // surface a duplicate-key error even though the caller supplied valid
  // credentials. The compound index is the arbiter; let Mongo perform the
  // registration as one atomic upsert instead.
  return ServiceInfoModel.findOneAndUpdate(
    { service, id, vendorId },
    { $set: { data } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}
