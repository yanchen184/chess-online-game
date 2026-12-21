if (process.env.REACT_APP_TARGET === 'crazygames') {
  require('./crazygames/main').startCrazyGames();
} else {
  require('./webMain');
}
