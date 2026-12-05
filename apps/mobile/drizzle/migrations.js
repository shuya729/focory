// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import m0000 from "./0000_numerous_butterfly.sql";
import m0001 from "./0001_flippant_shotgun.sql";
import m0002 from "./0002_lowly_molly_hayes.sql";
import m0003 from "./0003_chubby_thaddeus_ross.sql";
import journal from "./meta/_journal.json";

export default {
  journal,
  migrations: {
    m0000,
    m0001,
    m0002,
    m0003,
  },
};
