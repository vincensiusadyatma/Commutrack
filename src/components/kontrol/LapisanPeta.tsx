import { ZOOM_LABEL_DETAIL, KOSONG, mpp, PALET } from "@/lib/peta/konstanta";
import type { ExpressionSpecification, FilterSpecification, GeoJSONSourceSpecification } from "maplibre-gl";
import { memo } from "react";
import { Layer, Source } from "react-map-gl/maplibre";
import { skalaZoom } from "@/lib/gerbong";
import type { arahCahaya } from "@/lib/langit";
import type { lahanStasiun } from "@/lib/peta/geo";
import { bayangGedung, GEDUNG_DEKAT, geserBayangan, gradasi, type Suasana, TINGGI_GEDUNG } from "@/lib/peta/gaya";
import { GPU_LEMAH } from "@/lib/peta/mutu";
import { BELOK, LINTANG, pxSepur, SEPUR } from "@/lib/sepur";

const meterPx = (m: number, min = 0) =>
  [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    ...[15, 16, 17, 18, 20, 22].flatMap((z) => [z, Math.sign(m) * Math.max(min, (Math.abs(m) * skalaZoom(z).lebar) / mpp(z, -7.5))]),
  ] as ExpressionSpecification;
const LEBAR_SEPUR = 1.067;
const LEBAR_KERIKIL = { tunggal: 3.4, ganda: 4.6 };
const tiapZoom = (dari: number, isi: (z: number) => ExpressionSpecification | number) =>
  [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    ...Array.from({ length: 2 * (22 - dari) + 1 }, (_, i) => dari + i / 2).flatMap((z) => [z, isi(z)]),
  ] as ExpressionSpecification;
const geserRel = (tiga: boolean, samping = 0) =>
  tiapZoom(15, (z) => {
    const { utama, belok } = pxSepur(z, tiga);
    const px = 1 / mpp(z, LINTANG);
    return ["+", samping * skalaZoom(z).lebar * px, ["*", ["get", "utama"], ["+", utama - SEPUR * px, ["*", ["get", "bagian"], belok - BELOK * px]]]];
  });
const susunGeserRute = (tiga: boolean) =>
  tiapZoom(11, (z) => ["+", ["*", ["get", "geser"], Math.min(1, Math.max(0, (16 - z) / 2))], ["*", ["get", "sisi"], pxSepur(z, tiga).utama]]);
const GESER_RUTE = { datar: susunGeserRute(false), miring: susunGeserRute(true) };
const GESER_REL = { datar: geserRel(false), miring: geserRel(true) };
const GESER_BATANG = [-1, 1].map((sisi) => ({ datar: geserRel(false, (sisi * LEBAR_SEPUR) / 2), miring: geserRel(true, (sisi * LEBAR_SEPUR) / 2) }));
const TEBAL_ATAP = 0.7;
const JARAK_LAHAN_M = 14;
const OPAS_PILIHAN: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 15.5, 1, 16.5, 0.45];

type Props = {
  pal: (typeof PALET)["terang" | "gelap"];
  tiga: boolean;
  ganda: boolean;
  berjalan: boolean;
  lahan: ReturnType<typeof lahanStasiun> | null;
  suasana: Suasana;
  cahaya: ReturnType<typeof arahCahaya> | null;
  jangkauan: GeoJSONSourceSpecification["data"];
  garisRute: GeoJSONSourceSpecification["data"];
  garisRel: GeoJSONSourceSpecification["data"];
  titikStasiun: GeoJSONSourceSpecification["data"];
  rutePilih: string | undefined;
  lebarFrek: ExpressionSpecification | number;
  jalur: string | null;
};

export default memo(function LapisanPeta({
  pal,
  tiga,
  ganda,
  berjalan,
  lahan,
  suasana,
  cahaya,
  jangkauan,
  garisRute,
  garisRel,
  titikStasiun,
  rutePilih,
  lebarFrek,
  jalur,
}: Props) {
  const sudut = tiga ? "miring" : "datar";
  const geserRute = GESER_RUTE[sudut];
  const saring: FilterSpecification = jalur ? ["==", ["get", "kunci"], jalur] : ["has", "kunci"];
  const warna = (jenis: "gedung" | "atap", i: 0 | 1 | 2) => gradasi(PALET.terang[jenis][i], PALET.gelap[jenis][i], suasana);
  const diLuarStasiun: ExpressionSpecification = lahan ? [">", ["distance", lahan], JARAK_LAHAN_M] : ["all"];
  const gedungTampak: FilterSpecification = berjalan ? ["all", GEDUNG_DEKAT, diLuarStasiun] : diLuarStasiun;
  const dipilih: ExpressionSpecification = ["in", `|${rutePilih}|`, ["get", "rute"]];
  return (
    <>
      <Layer
        id="bayang-gedung"
        type="fill"
        source="openmaptiles"
        source-layer="building"
        minzoom={14.5}
        beforeId="bangunan"
        paint={{
          "fill-antialias": false,
          "fill-color": gradasi(PALET.terang.bayang, PALET.gelap.bayang, suasana),
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14.5, 0, 15.2, 0.2 + 0.2 * suasana.malam],
          "fill-translate": geserBayangan(bayangGedung(cahaya)),
          "fill-translate-anchor": "map",
        }}
      />
      {tiga && (
        <>
          <Layer
            id="gedung-3d"
            type="fill-extrusion"
            source="openmaptiles"
            source-layer="building"
            minzoom={14.5}
            beforeId="rute-tepi"
            filter={gedungTampak}
            paint={{
              "fill-extrusion-color": ["interpolate", ["linear"], TINGGI_GEDUNG, 4, warna("gedung", 0), 22, warna("gedung", 1), 90, warna("gedung", 2)],
              "fill-extrusion-vertical-gradient": true,
              "fill-extrusion-height": TINGGI_GEDUNG,
              "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
              "fill-extrusion-opacity": 1,
            }}
          />
          {!GPU_LEMAH && (
            <Layer
              id="atap-3d"
              type="fill-extrusion"
              source="openmaptiles"
              source-layer="building"
              minzoom={15.5}
              beforeId="rute-tepi"
              filter={gedungTampak}
              paint={{
                "fill-extrusion-color": ["step", TINGGI_GEDUNG, warna("atap", 0), 11, warna("atap", 1), 26, warna("atap", 2)],
                "fill-extrusion-height": ["+", TINGGI_GEDUNG, TEBAL_ATAP],
                "fill-extrusion-base": TINGGI_GEDUNG,
                "fill-extrusion-opacity": 1,
              }}
            />
          )}
        </>
      )}
      <Source id="jangkauan" type="geojson" data={jangkauan}>
        <Layer id="jangkauan-isi" type="fill" filter={["==", ["geometry-type"], "Polygon"]} paint={{ "fill-color": pal.labelTeks, "fill-opacity": 0.08 }} />
        <Layer
          id="jangkauan-garis"
          type="line"
          filter={["==", ["geometry-type"], "Polygon"]}
          paint={{ "line-color": pal.labelTeks, "line-width": 1.5, "line-dasharray": [2, 2], "line-opacity": 0.7 }}
        />
        <Layer
          id="jangkauan-label"
          type="symbol"
          filter={["==", ["geometry-type"], "Point"]}
          layout={{ "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-anchor": "bottom", "text-offset": [0, -0.3] }}
          paint={{ "text-color": pal.labelTeks, "text-halo-color": pal.labelHalo, "text-halo-width": 1.5 }}
        />
      </Source>
      <Source id="rute" type="geojson" data={garisRute}>
        <Layer
          id="rute-tepi"
          type="line"
          filter={saring}
          paint={{ "line-color": pal.rutePinggir, "line-width": rutePilih ? 7 : ["+", lebarFrek, 2.5], "line-offset": geserRute }}
        />
        <Layer
          id="rute-garis"
          type="line"
          filter={saring}
          paint={{
            "line-color": ["get", "warna"],
            "line-offset": geserRute,
            "line-width": rutePilih ? ["case", dipilih, 6, 4] : lebarFrek,
            "line-opacity": rutePilih ? ["case", dipilih, 0, 0.35] : 0.85,
          }}
        />
      </Source>
      <Source id="rel" type="geojson" data={garisRel}>
        <Layer
          id="rel-kerikil"
          type="line"
          minzoom={15.5}
          layout={{ "line-join": "round" }}
          paint={{
            "line-color": pal.kerikil,
            "line-width": meterPx(ganda ? LEBAR_KERIKIL.ganda : LEBAR_KERIKIL.tunggal),
            "line-offset": GESER_REL[sudut],
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 15.5, 0, 16.2, 1],
          }}
        />
        <Layer
          id="rel-bantalan"
          type="line"
          minzoom={17}
          paint={{
            "line-color": pal.bantalan,
            "line-width": meterPx(2.4),
            "line-offset": GESER_REL[sudut],
            "line-dasharray": [0.09, 0.16],
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 17, 0, 17.5, 1],
          }}
        />
        {[-1, 1].map((sisi, i) => (
          <Layer
            key={sisi}
            id={`rel-batang-${sisi}`}
            type="line"
            minzoom={15.5}
            layout={{ "line-join": "round" }}
            paint={{
              "line-color": pal.rel,
              "line-width": meterPx(0.12, 1),
              "line-offset": GESER_BATANG[i][sudut],
              "line-opacity": ["interpolate", ["linear"], ["zoom"], 15.5, 0, 16.2, 1],
            }}
          />
        ))}
      </Source>
      <Source id="rute-pilihan" type="geojson" data={KOSONG}>
        <Layer
          id="pilihan-lewat"
          type="line"
          filter={["==", ["get", "jenis"], "lewat"]}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": pal.ruteLewat, "line-width": 4, "line-dasharray": [1, 1.6], "line-offset": geserRute, "line-opacity": OPAS_PILIHAN }}
        />
        <Layer
          id="pilihan-depan-tepi"
          type="line"
          filter={["==", ["get", "jenis"], "depan"]}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": pal.rutePinggir, "line-width": 11, "line-offset": geserRute, "line-opacity": OPAS_PILIHAN }}
        />
        <Layer
          id="pilihan-depan"
          type="line"
          filter={["==", ["get", "jenis"], "depan"]}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": ["get", "warna"], "line-width": 7, "line-offset": geserRute, "line-opacity": OPAS_PILIHAN }}
        />
      </Source>
      <Source id="stasiun" type="geojson" data={titikStasiun}>
        <Layer
          id="stasiun-titik"
          type="circle"
          minzoom={ZOOM_LABEL_DETAIL}
          paint={{
            "circle-radius": [
              "interpolate",
              ["linear"],
              ["zoom"],
              9,
              ["case", ["==", ["get", "transit"], 1], 7.2, 4.5],
              13,
              ["case", ["==", ["get", "transit"], 1], 9.6, 6],
            ],
            "circle-color": pal.stasiunIsi,
            "circle-stroke-width": ["case", ["==", ["get", "transit"], 1], 3, 2],
            "circle-stroke-color": pal.stasiunGaris,
          }}
        />
        <Layer
          id="stasiun-nama"
          type="symbol"
          minzoom={ZOOM_LABEL_DETAIL}
          layout={{
            "text-field": ["upcase", ["get", "nama"]],
            "text-font": ["Noto Sans Regular"],
            "text-size": 11,
            "text-offset": [0, 1.2],
            "text-anchor": "top",
            "text-letter-spacing": 0.05,
          }}
          paint={{ "text-color": pal.labelTeks, "text-halo-color": pal.labelHalo, "text-halo-width": 1.5 }}
        />
      </Source>
    </>
  );
});
