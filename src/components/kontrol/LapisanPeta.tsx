import { ZOOM_LABEL_DETAIL, KOSONG, GESER_ZOOM, ZOOM_3D, mpp, ZOOM_IKON_HILANG, PALET } from "@/lib/peta/konstanta";
import { UKURAN_IKON_ZOOM } from "@/lib/peta/kereta2d";
import type { ExpressionSpecification, FilterSpecification, GeoJSONSourceSpecification } from "maplibre-gl";
import { memo } from "react";
import { Layer, Source } from "react-map-gl/maplibre";
import { skalaZoom } from "@/lib/gerbong";
import { campur } from "@/lib/langit";

// Semua sumber dan layer MapLibre milik aplikasi. Urutan di sini = urutan gambar.
const meterPx = (m: number, min = 0) =>
  [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    ...[15, 16, 17, 18, 20, 22].flatMap((z) => [z, Math.sign(m) * Math.max(min, (Math.abs(m) * skalaZoom(z).lebar) / mpp(z, -7.5))]),
  ] as ExpressionSpecification;
const LEBAR_SEPUR = 1.067;
const OPAS_PILIHAN: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 15.5, 1, 16.5, 0.45];

type Props = {
  pal: (typeof PALET)["terang" | "gelap"];
  tiga: boolean;
  siang: number;
  senja: number;
  jangkauan: GeoJSONSourceSpecification["data"];
  garisRute: GeoJSONSourceSpecification["data"];
  garisRel: GeoJSONSourceSpecification["data"];
  titikStasiun: GeoJSONSourceSpecification["data"];
  rutePilih: string | undefined;
  lebarFrek: ExpressionSpecification | number;
  jalur: string | null; // kunci legenda yang dipilih
  ikonSiap: boolean;
};

// memo: Peta dirender ulang tiap detik saat kereta dipilih, sedangkan lapisan hampir tidak pernah berubah.
export default memo(function LapisanPeta({ pal, tiga, siang, senja, jangkauan, garisRute, garisRel, titikStasiun, rutePilih, lebarFrek, jalur, ikonSiap }: Props) {
  const saring: FilterSpecification = jalur ? ["==", ["get", "kunci"], jalur] : ["has", "kunci"];
  const dipilih: ExpressionSpecification = ["in", `|${rutePilih}|`, ["get", "rute"]];
  return (
    <>
      {tiga && (
        <Layer
          id="gedung-3d"
          type="fill-extrusion"
          source="openmaptiles"
          source-layer="building"
          minzoom={14}
          beforeId="rute-tepi"
          paint={{
            "fill-extrusion-color": campur(campur(pal.gedung, "#232a45", 0.55 * (1 - siang)), "#f3c79c", 0.3 * senja),
            "fill-extrusion-vertical-gradient": true,
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 1, // tembus pandang memaksa gedung digambar dua kali
          }}
        />
      )}
      <Layer
        id="malam"
        type="background"
        paint={{ "background-color": campur("#0a1233", "#ff8a3d", 0.7 * senja), "background-opacity": pal.malam * (1 - siang) + 0.06 * senja }}
      />
      <Source id="jangkauan" type="geojson" data={jangkauan}>
        <Layer id="jangkauan-isi" type="fill" filter={["==", ["geometry-type"], "Polygon"]} paint={{ "fill-color": "#d97706", "fill-opacity": 0.08 }} />
        <Layer
          id="jangkauan-garis"
          type="line"
          filter={["==", ["geometry-type"], "Polygon"]}
          paint={{ "line-color": "#d97706", "line-width": 1.5, "line-dasharray": [2, 2], "line-opacity": 0.8 }}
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
          paint={{ "line-color": pal.rutePinggir, "line-width": rutePilih ? 7 : ["+", lebarFrek, 2.5], "line-offset": GESER_ZOOM }}
        />
        <Layer
          id="rute-garis"
          type="line"
          filter={saring}
          paint={{
            "line-color": ["get", "warna"],
            "line-offset": GESER_ZOOM,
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
          paint={{ "line-color": pal.kerikil, "line-width": meterPx(3.4), "line-opacity": ["interpolate", ["linear"], ["zoom"], 15.5, 0, 16.2, 1] }}
        />
        <Layer
          id="rel-bantalan"
          type="line"
          minzoom={17}
          paint={{
            "line-color": pal.bantalan,
            "line-width": meterPx(2.4),
            "line-dasharray": [0.09, 0.16],
            "line-opacity": ["interpolate", ["linear"], ["zoom"], 17, 0, 17.5, 1],
          }}
        />
        {[-1, 1].map((sisi) => (
          <Layer
            key={sisi}
            id={`rel-batang-${sisi}`}
            type="line"
            minzoom={15.5}
            layout={{ "line-join": "round" }}
            paint={{
              "line-color": pal.rel,
              "line-width": meterPx(0.12, 1),
              "line-offset": meterPx((sisi * LEBAR_SEPUR) / 2),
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
          paint={{ "line-color": pal.ruteLewat, "line-width": 4, "line-dasharray": [1, 1.6], "line-offset": GESER_ZOOM, "line-opacity": OPAS_PILIHAN }}
        />
        <Layer
          id="pilihan-depan-tepi"
          type="line"
          filter={["==", ["get", "jenis"], "depan"]}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": pal.rutePinggir, "line-width": 11, "line-offset": GESER_ZOOM, "line-opacity": OPAS_PILIHAN }}
        />
        <Layer
          id="pilihan-depan"
          type="line"
          filter={["==", ["get", "jenis"], "depan"]}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": ["get", "warna"], "line-width": 7, "line-offset": GESER_ZOOM, "line-opacity": OPAS_PILIHAN }}
        />
      </Source>
      <Source id="kereta-ekor" type="geojson" lineMetrics data={KOSONG}>
        <Layer
          id="kereta-ekor"
          type="line"
          maxzoom={ZOOM_IKON_HILANG}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{
            "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, pal.ekor[0], 1, pal.ekor[1]],
            "line-width": ["interpolate", ["linear"], ["zoom"], 9, 3, 15, 7],
            "line-offset": GESER_ZOOM,
            "line-opacity": ["interpolate", ["linear"], ["zoom"], ZOOM_3D, 1, ZOOM_IKON_HILANG, 0],
          }}
        />
      </Source>
      {ikonSiap && (
        <Source id="kereta" type="geojson" data={KOSONG}>
        <Layer
          id="kereta-ikon"
          type="symbol"
          maxzoom={ZOOM_IKON_HILANG}
          paint={{ "icon-opacity": ["interpolate", ["linear"], ["zoom"], ZOOM_3D, 1, ZOOM_IKON_HILANG, 0] }}
          layout={{
            "icon-image": ["get", "ikon"],
            "icon-rotate": ["get", "rotasi"],
            "icon-rotation-alignment": "map",
            "icon-pitch-alignment": "map",
            "icon-size": UKURAN_IKON_ZOOM,
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
          }}
        />
        <Layer
          id="kereta-label"
          type="symbol"
          minzoom={ZOOM_LABEL_DETAIL}
          maxzoom={ZOOM_3D}
          layout={{
            "text-field": ["get", "label"],
            "text-font": ["Noto Sans Bold"],
            "text-size": 12,
            "text-offset": [0, -1.4],
            "text-anchor": "bottom",
            "text-allow-overlap": false,
          }}
          paint={{ "text-color": pal.kereta, "text-halo-color": pal.keretaHalo, "text-halo-width": 2 }}
        />
      </Source>
      )}
      <Source id="stasiun" type="geojson" data={titikStasiun}>
        <Layer
          id="stasiun-titik"
          type="circle"
          minzoom={ZOOM_LABEL_DETAIL}
          paint={{
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, ["case", ["==", ["get", "transit"], 1], 7.2, 4.5], 13, ["case", ["==", ["get", "transit"], 1], 9.6, 6]],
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
