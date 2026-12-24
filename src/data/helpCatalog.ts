export interface HelpSectionSpec {
  id: "elevator" | "apartments" | "shops" | "vips" | "sublevels" | "extras";
  iconPath: string;
  titleKey: string;
  itemKeys: readonly string[];
}

export const HELP_CATALOG: readonly HelpSectionSpec[] = [
  {
    id: "elevator",
    iconPath: "assets/sprites/icons/elev_arrows.png",
    titleKey: "help.sec.elevator.title",
    itemKeys: [
      "help.sec.elevator.1",
      "help.sec.elevator.2",
      "help.sec.elevator.3",
    ],
  },
  {
    id: "apartments",
    iconPath: "assets/sprites/icons/heart_pink.png",
    titleKey: "help.sec.apartments.title",
    itemKeys: [
      "help.sec.apartments.1",
      "help.sec.apartments.2",
      "help.sec.apartments.3",
    ],
  },
  {
    id: "shops",
    iconPath: "assets/sprites/icons/stock_box.png",
    titleKey: "help.sec.shops.title",
    itemKeys: [
      "help.sec.shops.1",
      "help.sec.shops.2",
      "help.sec.shops.3",
    ],
  },
  {
    id: "vips",
    iconPath: "assets/sprites/icons/vip_crown.png",
    titleKey: "help.sec.vips.title",
    itemKeys: [
      "help.sec.vips.1",
      "help.sec.vips.2",
      "help.sec.vips.3",
    ],
  },
  {
    id: "sublevels",
    iconPath: "assets/sprites/icons/magnifying_glass.png",
    titleKey: "help.sec.sublevels.title",
    itemKeys: [
      "help.sec.sublevels.1",
      "help.sec.sublevels.2",
      "help.sec.sublevels.3",
    ],
  },
  {
    id: "extras",
    iconPath: "assets/sprites/icons/camera.png",
    titleKey: "help.sec.extras.title",
    itemKeys: [
      "help.sec.extras.1",
      "help.sec.extras.2",
      "help.sec.extras.3",
    ],
  },
] as const;
