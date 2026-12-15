import { create, createFileRegistry, fromBinary, toJson, type DescMessage, type DescMethod, type MessageInitShape, type Registry } from '@bufbuild/protobuf';
import {
  FieldDescriptorProto_Label as Label,
  FieldDescriptorProto_Type as Kind,
  MethodOptions_IdempotencyLevel as Idempotency,
  DescriptorProtoSchema,
  EnumDescriptorProtoSchema,
  FieldDescriptorProtoSchema,
  FileDescriptorProtoSchema,
  ServiceDescriptorProtoSchema,
  FileDescriptorSetSchema,
  file_google_protobuf_any,
  file_google_protobuf_api,
  file_google_protobuf_descriptor,
  file_google_protobuf_duration,
  file_google_protobuf_empty,
  file_google_protobuf_field_mask,
  file_google_protobuf_source_context,
  file_google_protobuf_struct,
  file_google_protobuf_timestamp,
  file_google_protobuf_type,
  file_google_protobuf_wrappers,
} from '@bufbuild/protobuf/wkt';
import protobuf from 'protobufjs';
import descriptorJson from 'protobufjs/google/protobuf/descriptor.json' with { type: 'json' };
import { base64 } from './envelope.ts';
import { GOOGLE_RPC_PROTO } from './google-rpc.ts';

export type SchemaSource = { name: string; text?: string; base64?: string };

type FileInit = MessageInitShape<typeof FileDescriptorProtoSchema>;
type MessageInit = MessageInitShape<typeof DescriptorProtoSchema>;
type FieldInit = MessageInitShape<typeof FieldDescriptorProtoSchema>;
type EnumInit = MessageInitShape<typeof EnumDescriptorProtoSchema>;
type ServiceInit = MessageInitShape<typeof ServiceDescriptorProtoSchema>;
type Draft = { name: string; package: string; syntax: string; messageType: MessageInit[]; enumType: EnumInit[]; service: ServiceInit[]; deps: Set<string> };
const parser = protobuf.parse as typeof protobuf.parse & { filename: string | null };
type Definition = protobuf.Type | protobuf.Enum | protobuf.Service;

const WKT = [
  file_google_protobuf_any,
  file_google_protobuf_api,
  file_google_protobuf_descriptor,
  file_google_protobuf_duration,
  file_google_protobuf_empty,
  file_google_protobuf_field_mask,
  file_google_protobuf_source_context,
  file_google_protobuf_struct,
  file_google_protobuf_timestamp,
  file_google_protobuf_type,
  file_google_protobuf_wrappers,
];

const WKT_FILE = new Map(WKT.flatMap((file) => [...file.messages, ...file.enums].map((d) => [d.typeName, file.proto.name] as const)));

const SCALAR: Record<string, Kind> = {
  double: Kind.DOUBLE,
  float: Kind.FLOAT,
  int64: Kind.INT64,
  uint64: Kind.UINT64,
  int32: Kind.INT32,
  fixed64: Kind.FIXED64,
  fixed32: Kind.FIXED32,
  bool: Kind.BOOL,
  string: Kind.STRING,
  bytes: Kind.BYTES,
  uint32: Kind.UINT32,
  sfixed32: Kind.SFIXED32,
  sfixed64: Kind.SFIXED64,
  sint32: Kind.SINT32,
  sint64: Kind.SINT64,
};

const isDefinition = (o: protobuf.ReflectionObject): o is Definition =>
  o instanceof protobuf.Type || o instanceof protobuf.Enum || o instanceof protobuf.Service;
const isSynthetic = (o: protobuf.OneOf) => o.fieldsArray.length === 1 && o.fieldsArray[0]?.options?.proto3_optional === true;
const entryName = (field: string) => field.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') + 'Entry';
const jsonNameOf = (field: protobuf.Field) => {
  const custom = field.options?.json_name;
  if (typeof custom === 'string') return custom;
  let out = '';
  let upper = false;
  for (const c of field.name) {
    if (c === '_') upper = true;
    else {
      out += upper ? c.toUpperCase() : c;
      upper = false;
    }
  }
  return out;
};
const bare = (fullName: string) => fullName.replace(/^\./, '');

function fileOf(definition: protobuf.ReflectionObject): string {
  let top = definition;
  while (top.parent instanceof protobuf.Type) top = top.parent;
  const wkt = WKT_FILE.get(bare(top.fullName));
  if (wkt) return wkt;
  if (!top.filename) throw new Error(`${bare(top.fullName)} has no source file`);
  return top.filename;
}

function toFiles(root: protobuf.Root): FileInit[] {
  const files = new Map<string, Draft>();

  const typeOf = (deps: Set<string>, typeName: string, resolved: protobuf.ReflectionObject | null) => {
    if (!resolved) {
      const kind = SCALAR[typeName];
      if (kind === undefined) throw new Error(`Unknown field type ${typeName}`);
      return { type: kind };
    }
    deps.add(fileOf(resolved));
    return { type: resolved instanceof protobuf.Enum ? Kind.ENUM : Kind.MESSAGE, typeName: resolved.fullName };
  };

  const enumOf = (e: protobuf.Enum): EnumInit => ({
    name: e.name,
    value: Object.entries(e.values).map(([name, number]) => ({ name, number })),
  });

  const messageOf = (t: protobuf.Type, deps: Set<string>, proto3: boolean): MessageInit => {
    const oneofs = [...t.oneofsArray.filter((o) => !isSynthetic(o)), ...t.oneofsArray.filter(isSynthetic)];
    const nestedType: MessageInit[] = [];
    const enumType: EnumInit[] = [];
    for (const nested of t.nestedArray) {
      if (nested instanceof protobuf.Type) nestedType.push(messageOf(nested, deps, proto3));
      else if (nested instanceof protobuf.Enum) enumType.push(enumOf(nested));
    }
    const field = t.fieldsArray
      .filter((f) => !f.declaringField)
      .map((f): FieldInit => {
        if (f instanceof protobuf.MapField) {
          const entry = entryName(f.name);
          nestedType.push({
            name: entry,
            options: { mapEntry: true },
            field: [
              { name: 'key', jsonName: 'key', number: 1, label: Label.OPTIONAL, ...typeOf(deps, f.keyType, null) },
              { name: 'value', jsonName: 'value', number: 2, label: Label.OPTIONAL, ...typeOf(deps, f.type, f.resolvedType) },
            ],
          });
          return { name: f.name, jsonName: jsonNameOf(f), number: f.id, label: Label.REPEATED, type: Kind.MESSAGE, typeName: `${t.fullName}.${entry}` };
        }
        const synthetic = f.partOf ? isSynthetic(f.partOf) : false;
        return {
          name: f.name,
          jsonName: jsonNameOf(f),
          number: f.id,
          label: f.repeated ? Label.REPEATED : f.required ? Label.REQUIRED : Label.OPTIONAL,
          ...typeOf(deps, f.type, f.resolvedType),
          ...(f.partOf && (proto3 || !synthetic) && { oneofIndex: oneofs.indexOf(f.partOf) }),
          ...(proto3 && synthetic && { proto3Optional: true }),
        };
      });
    return {
      name: t.name,
      field,
      nestedType,
      enumType,
      oneofDecl: (proto3 ? oneofs : oneofs.filter((o) => !isSynthetic(o))).map((o) => ({ name: o.name })),
    };
  };

  const serviceOf = (s: protobuf.Service, deps: Set<string>): ServiceInit => ({
    name: s.name,
    method: s.methodsArray.map((m) => {
      const idempotency = String(m.options?.idempotency_level);
      deps.add(fileOf(m.resolvedRequestType!));
      deps.add(fileOf(m.resolvedResponseType!));
      return {
        name: m.name,
        inputType: m.resolvedRequestType!.fullName,
        outputType: m.resolvedResponseType!.fullName,
        clientStreaming: Boolean(m.requestStream),
        serverStreaming: Boolean(m.responseStream),
        ...(idempotency in Idempotency && { options: { idempotencyLevel: Idempotency[idempotency as keyof typeof Idempotency] } }),
      };
    }),
  });

  const visit = (ns: protobuf.NamespaceBase) => {
    for (const child of ns.nestedArray) {
      if (bare(child.fullName).startsWith('google.protobuf.')) continue;
      if (!isDefinition(child)) {
        if (child instanceof protobuf.Namespace) visit(child);
        continue;
      }
      const name = fileOf(child);
      const proto3 = (child as { _edition?: string })._edition === 'proto3';
      const file: Draft = files.get(name) ?? { name, package: bare(ns.fullName), syntax: proto3 ? 'proto3' : 'proto2', messageType: [], enumType: [], service: [], deps: new Set() };
      files.set(name, file);
      if (child instanceof protobuf.Type) file.messageType.push(messageOf(child, file.deps, proto3));
      else if (child instanceof protobuf.Enum) file.enumType.push(enumOf(child));
      else file.service.push(serviceOf(child, file.deps));
    }
  };
  visit(root);

  return [...files.values()].map(({ deps, ...file }) => ({ ...file, dependency: [...deps].filter((d) => d !== file.name) }));
}

function compileProto(sources: SchemaSource[]): FileInit[] {
  const root = new protobuf.Root();
  root.addJSON(descriptorJson.nested);
  for (const [name, json] of Object.entries(protobuf.common)) {
    if (name.endsWith('.proto') && !name.endsWith('descriptor.proto')) root.addJSON((json as { nested: protobuf.INamespace['nested'] }).nested!);
  }
  for (const source of sources) {
    parser.filename = source.name;
    try {
      protobuf.parse(source.text!, root, { keepCase: true });
    } finally {
      parser.filename = null;
    }
  }
  root.resolveAll();
  return toFiles(root);
}

export type Schemas = { registry: Registry; services: Record<string, string[]> };

export function buildRegistry(sources: SchemaSource[]): Schemas {
  const files = new Map<string, FileInit>(WKT.map((f) => [f.proto.name, f.proto]));
  const owned: Record<string, string[]> = {};
  for (const source of sources.filter((s) => s.base64 !== undefined)) {
    const bytes = base64(source.base64!);
    const set = bytes && fromBinary(FileDescriptorSetSchema, bytes);
    if (!set?.file.length) throw new Error(`${source.name} is not a descriptor set`);
    owned[source.name] = set.file.map((f) => f.name);
    for (const file of set.file) if (!files.has(file.name)) files.set(file.name, file);
  }
  const texts = sources.filter((s) => s.text !== undefined);
  const hasRpc = [...files.values()].some((f) => f.package === 'google.rpc') || texts.some((s) => /^\s*package\s+google\.rpc\s*;/m.test(s.text!));
  for (const file of compileProto(hasRpc ? texts : [{ name: 'google/rpc/status.proto', text: GOOGLE_RPC_PROTO }, ...texts])) files.set(file.name!, file);
  for (const source of texts) owned[source.name] = [source.name];

  const ordered = new Map<string, FileInit>();
  const seen = new Set<string>();
  const place = (file: FileInit) => {
    if (seen.has(file.name!)) return;
    seen.add(file.name!);
    for (const dep of file.dependency ?? []) {
      const found = files.get(dep);
      if (found) place(found);
    }
    ordered.set(file.name!, file);
  };
  for (const file of files.values()) place(file);
  const registry = createFileRegistry(create(FileDescriptorSetSchema, { file: [...ordered.values()] }));
  const services = [...registry].filter((d) => d.kind === 'service');
  return {
    registry,
    services: Object.fromEntries(
      Object.entries(owned).map(([name, fileNames]) => [name, services.filter((s) => fileNames.includes(s.file.proto.name)).map((s) => s.typeName)]),
    ),
  };
}

export function methodOf(registry: Registry | undefined, procedure: string): DescMethod | undefined {
  const [service, method] = procedure.split('/');
  return registry?.getService(service ?? '')?.methods.find((m) => m.name === method);
}

export function typedMessage(registry: Registry, desc: DescMessage, bytes: Uint8Array): unknown {
  try {
    return toJson(desc, fromBinary(desc, bytes), { registry });
  } catch {
    return undefined;
  }
}
