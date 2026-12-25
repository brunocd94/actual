import {
  getInstitutionLogo,
  getInstitutionTileColor,
} from '#util/institutions';

type InstitutionLogoProps = {
  id: string;
  size?: number;
};

export function InstitutionLogo({ id, size = 32 }: InstitutionLogoProps) {
  const tileColor = getInstitutionTileColor(id);

  return (
    <img
      src={getInstitutionLogo(id)}
      alt=""
      data-institution={id}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        boxSizing: 'border-box',
        // The others are a bare mark, drawn for a white background.
        padding: tileColor ? 0 : 3,
        borderRadius: size / 4,
        objectFit: 'contain',
        // oxlint-disable-next-line myfinances/no-color-literals
        backgroundColor: tileColor ?? 'white',
      }}
    />
  );
}
