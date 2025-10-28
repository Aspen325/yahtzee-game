import React, { useState, useEffect, useRef } from 'react';
import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Users, Plus, LogIn, Trophy, Award } from 'lucide-react';

const CATEGORIES = [
  { id: 'ones', label: 'Ones', upper: true },
  { id: 'twos', label: 'Twos', upper: true },
  { id: 'threes', label: 'Threes', upper: true },
  { id: 'fours', label: 'Fours', upper: true },
  { id: 'fives', label: 'Fives', upper: true },
  { id: 'sixes', label: 'Sixes', upper: true },
  { id: 'three_kind', label: '3 of a Kind' },
  { id: 'four_kind', label: '4 of a Kind' },
  { id: 'full_house', label: 'Full House' },
  { id: 'sm_straight', label: 'Sm Straight' },
  { id: 'lg_straight', label: 'Lg Straight' },
  { id: 'yahtzee', label: 'Yahtzee' },
  { id: 'chance', label: 'Chance' }
];

const DiceIcon = ({ value }) => {
  const icons = { 1: Dice1, 2: Dice2, 3: Dice3, 4: Dice4, 5: Dice5, 6: Dice6 };
  const Icon = icons[value] || Dice1;
  return <Icon className="w-full h-full" />;
};

export default function YahtzeeGame() {
  const [screen, setScreen] = useState('menu');
  const [playerName, setPlayerName] = useState('');
  const [gameCode, setGameCode] = useState('');
  const [currentGame, setCurrentGame] = useState(null);
  const [dice, setDice] = useState([1, 2, 3, 4, 5]);
  const [held, setHeld] = useState([false, false, false, false, false]);
  const [rollsLeft, setRollsLeft] = useState(3);
  const [loading, setLoading] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const [rollingDice, setRollingDice] = useState([false, false, false, false, false]);
  const [lastSync, setLastSync] = useState(0);
  const syncLock = useRef(false);
  const localStateRef = useRef({ held: [false, false, false, false, false] });
  const rollInProgress = useRef(false);

  useEffect(() => {
    if (currentGame?.code && !syncLock.current) {
      const interval = setInterval(async () => {
        await loadGame();
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [currentGame?.code]);

  const generateCode = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const createGame = async () => {
    if (!playerName.trim()) {
      alert('Please enter your name');
      return;
    }
    
    setLoading(true);
    const code = generateCode();
    const game = {
      code,
      players: [{ name: playerName, scores: {} }],
      currentPlayerIndex: 0,
      rollsLeft: 3,
      dice: [1, 2, 3, 4, 5],
      held: [false, false, false, false, false],
      created: Date.now(),
      lastUpdate: Date.now()
    };

    try {
      await window.storage.set(`game:${code}`, JSON.stringify(game), true);
      setCurrentGame(game);
      setGameCode(code);
      setDice(game.dice);
      setHeld(game.held);
      setRollsLeft(game.rollsLeft);
      localStateRef.current.held = game.held;
      setLastSync(Date.now());
      setScreen('game');
    } catch (error) {
      alert('Failed to create game: ' + error.message);
    }
    setLoading(false);
  };

  const joinGame = async () => {
    if (!playerName.trim() || !gameCode.trim()) {
      alert('Please enter your name and game code');
      return;
    }

    setLoading(true);
    try {
      const result = await window.storage.get(`game:${gameCode.toUpperCase()}`, true);
      if (!result) {
        alert('Game not found');
        setLoading(false);
        return;
      }

      const game = JSON.parse(result.value);
      if (!game.players.some(p => p.name === playerName)) {
        game.players.push({ name: playerName, scores: {} });
        game.lastUpdate = Date.now();
        await window.storage.set(`game:${gameCode.toUpperCase()}`, JSON.stringify(game), true);
      }
      
      setCurrentGame(game);
      setDice(game.dice);
      setHeld(game.held);
      setRollsLeft(game.rollsLeft);
      localStateRef.current.held = game.held;
      setLastSync(Date.now());
      setScreen('game');
    } catch (error) {
      alert('Failed to join game: ' + error.message);
    }
    setLoading(false);
  };

  const loadGame = async () => {
    if (!currentGame?.code || syncLock.current || rollInProgress.current) return;
    
    try {
      const result = await window.storage.get(`game:${currentGame.code}`, true);
      if (result) {
        const game = JSON.parse(result.value);
        
        if (game.lastUpdate > lastSync) {
          setCurrentGame(game);
          setDice(game.dice);
          setRollsLeft(game.rollsLeft);
          
          const myTurn = game.players[game.currentPlayerIndex].name === playerName;
          if (!myTurn || game.rollsLeft === 3) {
            setHeld(game.held);
            localStateRef.current.held = game.held;
          }
          
          setLastSync(game.lastUpdate);
        }
      }
    } catch (error) {
      console.error('Failed to load game:', error);
    }
  };

  const saveGame = async (updatedGame) => {
    syncLock.current = true;
    try {
      updatedGame.lastUpdate = Date.now();
      await window.storage.set(`game:${updatedGame.code}`, JSON.stringify(updatedGame), true);
      setCurrentGame(updatedGame);
      setLastSync(updatedGame.lastUpdate);
    } catch (error) {
      alert('Failed to save game: ' + error.message);
    } finally {
      setTimeout(() => {
        syncLock.current = false;
      }, 100);
    }
  };

  const rollDice = async () => {
    if (!isMyTurn() || rollsLeft === 0 || isRolling || rollInProgress.current) return;

    rollInProgress.current = true;
    setIsRolling(true);
    
    const currentHeld = [...localStateRef.current.held];
    const rollingMask = currentHeld.map(h => !h);
    setRollingDice(rollingMask);

    // Animate rolling
    const rollDuration = 400;
    const rollInterval = 50;
    const rollSteps = rollDuration / rollInterval;
    let step = 0;

    const animationInterval = setInterval(() => {
      step++;
      if (step < rollSteps) {
        setDice(prevDice => prevDice.map((d, i) => 
          rollingMask[i] ? Math.floor(Math.random() * 6) + 1 : d
        ));
      } else {
        clearInterval(animationInterval);
        
        // Final roll values
        const newDice = dice.map((d, i) => currentHeld[i] ? d : Math.floor(Math.random() * 6) + 1);
        const newRolls = rollsLeft - 1;

        setDice(newDice);
        setRollsLeft(newRolls);
        setRollingDice([false, false, false, false, false]);

        const updatedGame = {
          ...currentGame,
          dice: newDice,
          rollsLeft: newRolls,
          held: currentHeld
        };

        saveGame(updatedGame).then(() => {
          setIsRolling(false);
          rollInProgress.current = false;
        });
      }
    }, rollInterval);
  };

  const toggleHold = (index) => {
    if (!isMyTurn() || rollsLeft === 3 || isRolling || rollInProgress.current) return;
    
    const newHeld = [...localStateRef.current.held];
    newHeld[index] = !newHeld[index];
    localStateRef.current.held = newHeld;
    setHeld(newHeld);
    
    const updatedGame = {
      ...currentGame,
      held: newHeld
    };
    
    saveGame(updatedGame);
  };

  const calculateScore = (category, diceValues) => {
    const counts = diceValues.reduce((acc, val) => {
      acc[val] = (acc[val] || 0) + 1;
      return acc;
    }, {});

    const sorted = [...diceValues].sort((a, b) => a - b);
    const sum = diceValues.reduce((a, b) => a + b, 0);

    switch (category) {
      case 'ones': return counts[1] ? counts[1] * 1 : 0;
      case 'twos': return counts[2] ? counts[2] * 2 : 0;
      case 'threes': return counts[3] ? counts[3] * 3 : 0;
      case 'fours': return counts[4] ? counts[4] * 4 : 0;
      case 'fives': return counts[5] ? counts[5] * 5 : 0;
      case 'sixes': return counts[6] ? counts[6] * 6 : 0;
      case 'three_kind':
        return Object.values(counts).some(c => c >= 3) ? sum : 0;
      case 'four_kind':
        return Object.values(counts).some(c => c >= 4) ? sum : 0;
      case 'full_house':
        const vals = Object.values(counts).sort();
        return (vals.length === 2 && vals[0] === 2 && vals[1] === 3) ? 25 : 0;
      case 'sm_straight':
        const smStraights = [[1,2,3,4], [2,3,4,5], [3,4,5,6]];
        return smStraights.some(s => s.every(n => sorted.includes(n))) ? 30 : 0;
      case 'lg_straight':
        const lgStraights = [[1,2,3,4,5], [2,3,4,5,6]];
        return lgStraights.some(s => s.every(n => sorted.includes(n))) ? 40 : 0;
      case 'yahtzee':
        return Object.values(counts).some(c => c === 5) ? 50 : 0;
      case 'chance':
        return sum;
      default:
        return 0;
    }
  };

  const scoreCategory = async (categoryId) => {
    if (!isMyTurn() || rollsLeft === 3 || rollInProgress.current) return;

    const currentPlayer = currentGame.players[currentGame.currentPlayerIndex];
    if (currentPlayer.scores[categoryId] !== undefined) return;

    rollInProgress.current = true;
    
    const score = calculateScore(categoryId, dice);
    const updatedPlayers = [...currentGame.players];
    updatedPlayers[currentGame.currentPlayerIndex].scores[categoryId] = score;

    const nextPlayerIndex = (currentGame.currentPlayerIndex + 1) % currentGame.players.length;

    const updatedGame = {
      ...currentGame,
      players: updatedPlayers,
      currentPlayerIndex: nextPlayerIndex,
      rollsLeft: 3,
      dice: [1, 2, 3, 4, 5],
      held: [false, false, false, false, false]
    };

    await saveGame(updatedGame);
    setRollsLeft(3);
    setHeld([false, false, false, false, false]);
    localStateRef.current.held = [false, false, false, false, false];
    
    setTimeout(() => {
      rollInProgress.current = false;
    }, 200);
  };

  const isMyTurn = () => {
    if (!currentGame) return false;
    return currentGame.players[currentGame.currentPlayerIndex].name === playerName;
  };

  const getTotalScore = (player) => {
    const scores = player.scores;
    let total = 0;
    let upperTotal = 0;

    CATEGORIES.forEach(cat => {
      if (scores[cat.id] !== undefined) {
        total += scores[cat.id];
        if (cat.upper) upperTotal += scores[cat.id];
      }
    });

    if (upperTotal >= 63) total += 35;
    return total;
  };

  const getUpperSectionTotal = (player) => {
    let upperTotal = 0;
    CATEGORIES.forEach(cat => {
      if (cat.upper && player.scores[cat.id] !== undefined) {
        upperTotal += player.scores[cat.id];
      }
    });
    return upperTotal;
  };

  const isGameOver = () => {
    if (!currentGame) return false;
    return currentGame.players.every(p => 
      CATEGORIES.every(cat => p.scores[cat.id] !== undefined)
    );
  };

  if (screen === 'menu') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-purple-700/20 via-transparent to-transparent"></div>
        <div className="relative bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl p-8 max-w-md w-full border border-purple-200">
          <div className="text-center mb-8">
            <div className="inline-block p-4 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl mb-4 shadow-lg">
              <Trophy className="w-12 h-12 text-white" />
            </div>
            <h1 className="text-5xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">Yahtzee</h1>
            <p className="text-gray-600 font-medium">Online Multiplayer</p>
          </div>
          
          <input
            type="text"
            placeholder="Enter your name"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            className="w-full px-4 py-3 border-2 border-purple-200 rounded-xl mb-6 text-lg focus:border-purple-500 focus:outline-none transition-colors bg-white/80"
          />

          <button
            onClick={createGame}
            disabled={loading}
            className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold py-4 px-6 rounded-xl mb-4 flex items-center justify-center gap-2 text-lg transition-all disabled:opacity-50 shadow-lg hover:shadow-xl"
          >
            <Plus size={24} />
            Create New Game
          </button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-purple-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500 font-medium">OR</span>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Game Code"
              value={gameCode}
              onChange={(e) => setGameCode(e.target.value.toUpperCase())}
              className="flex-1 px-4 py-3 border-2 border-purple-200 rounded-xl text-lg focus:border-purple-500 focus:outline-none transition-colors uppercase font-mono bg-white/80"
              maxLength={6}
            />
            <button
              onClick={joinGame}
              disabled={loading}
              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-3 px-6 rounded-xl flex items-center gap-2 transition-all disabled:opacity-50 shadow-lg hover:shadow-xl"
            >
              <LogIn size={20} />
              Join
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'game' && currentGame) {
    const gameOver = isGameOver();
    const myTurn = isMyTurn();

    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-purple-700/20 via-transparent to-transparent pointer-events-none"></div>
        
        <div className="relative max-w-7xl mx-auto">
          {/* Header */}
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl p-4 mb-4 border border-purple-200">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-2 rounded-lg shadow-md">
                  <span className="text-xs text-white/80 mr-2 font-medium">Code:</span>
                  <span className="text-lg font-bold text-white font-mono">{currentGame.code}</span>
                </div>
                {!gameOver && (
                  <div className={`px-4 py-2 rounded-lg shadow-md ${myTurn ? 'bg-gradient-to-r from-emerald-500 to-teal-500' : 'bg-gray-200'}`}>
                    <span className={`text-sm font-semibold ${myTurn ? 'text-white' : 'text-gray-700'}`}>
                      {myTurn ? '🎲 Your Turn!' : `⏳ ${currentGame.players[currentGame.currentPlayerIndex].name}'s Turn`}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-gray-300 bg-slate-800/50 px-3 py-2 rounded-lg">
                  <Users size={16} />
                  <span className="text-xs font-medium">
                    {currentGame.players.map((p, i) => (
                      <span key={i} className={`${p.name === playerName ? 'font-bold text-purple-300' : ''}`}>
                        {p.name}{i < currentGame.players.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setScreen('menu');
                  setCurrentGame(null);
                }}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg transition-colors font-semibold text-sm shadow-md"
              >
                Leave
              </button>
            </div>
          </div>

          {/* Game Over Banner */}
          {gameOver && (
            <div className="bg-gradient-to-r from-yellow-400 to-orange-500 rounded-2xl shadow-xl p-6 mb-4 border-2 border-yellow-300">
              <div className="flex items-center gap-3 mb-4">
                <Award className="w-10 h-10 text-white" />
                <h3 className="text-3xl font-bold text-white">Game Over!</h3>
              </div>
              <div className="bg-white rounded-xl p-4">
                {currentGame.players
                  .map(p => ({ ...p, total: getTotalScore(p) }))
                  .sort((a, b) => b.total - a.total)
                  .map((p, i) => (
                    <div key={i} className={`flex justify-between items-center py-2 ${i < currentGame.players.length - 1 ? 'border-b border-gray-200' : ''}`}>
                      <div className="flex items-center gap-3">
                        {i === 0 && <Trophy className="w-6 h-6 text-yellow-500" />}
                        <span className="text-lg font-semibold">
                          {i + 1}. {p.name}
                        </span>
                      </div>
                      <span className="text-xl font-bold text-purple-600">{p.total}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Main Game Area - Side by Side Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr,400px] gap-4">
            {/* Scorecard - Left Side */}
            <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl p-4 overflow-x-auto border border-purple-200">
              <h3 className="text-xl font-bold mb-3 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">Scorecard</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b-2 border-purple-200">
                    <th className="text-left py-2 px-2 font-bold text-gray-700 text-xs">Category</th>
                    {currentGame.players.map((player, i) => (
                      <th key={i} className="text-center py-2 px-2 min-w-[70px]">
                        <div className={`font-bold text-xs ${player.name === playerName ? 'text-purple-600' : 'text-gray-700'}`}>
                          {player.name}
                          {i === currentGame.currentPlayerIndex && !gameOver && (
                            <span className="ml-1 text-emerald-500">▶</span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CATEGORIES.filter(c => c.upper).map(cat => (
                    <tr key={cat.id} className="border-b border-gray-100 hover:bg-purple-50/50">
                      <td className="py-2 px-2 font-medium text-gray-700 text-xs">{cat.label}</td>
                      {currentGame.players.map((player, i) => (
                        <td key={i} className="text-center py-2 px-2">
                          {player.scores[cat.id] !== undefined ? (
                            <span className="font-semibold text-gray-800">{player.scores[cat.id]}</span>
                          ) : myTurn && !gameOver && rollsLeft < 3 && i === currentGame.currentPlayerIndex ? (
                            <button
                              onClick={() => scoreCategory(cat.id)}
                              disabled={rollInProgress.current}
                              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-2 py-1 rounded-lg text-xs font-bold transition-all shadow-md disabled:opacity-50"
                            >
                              {calculateScore(cat.id, dice)}
                            </button>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  
                  <tr className="bg-purple-50 font-semibold border-y-2 border-purple-200">
                    <td className="py-2 px-2 text-xs text-gray-700">Upper Total</td>
                    {currentGame.players.map((player, i) => (
                      <td key={i} className="text-center py-2 px-2 text-gray-800">{getUpperSectionTotal(player)}</td>
                    ))}
                  </tr>
                  <tr className="bg-yellow-50 font-semibold border-b-2 border-purple-200">
                    <td className="py-2 px-2 text-xs text-gray-700">Bonus (63+)</td>
                    {currentGame.players.map((player, i) => (
                      <td key={i} className="text-center py-2 px-2 text-amber-600">
                        {getUpperSectionTotal(player) >= 63 ? '+35' : '0'}
                      </td>
                    ))}
                  </tr>

                  {CATEGORIES.filter(c => !c.upper).map(cat => (
                    <tr key={cat.id} className="border-b border-gray-100 hover:bg-purple-50/50">
                      <td className="py-2 px-2 font-medium text-gray-700 text-xs">{cat.label}</td>
                      {currentGame.players.map((player, i) => (
                        <td key={i} className="text-center py-2 px-2">
                          {player.scores[cat.id] !== undefined ? (
                            <span className="font-semibold text-gray-800">{player.scores[cat.id]}</span>
                          ) : myTurn && !gameOver && rollsLeft < 3 && i === currentGame.currentPlayerIndex ? (
                            <button
                              onClick={() => scoreCategory(cat.id)}
                              disabled={rollInProgress.current}
                              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white px-2 py-1 rounded-lg text-xs font-bold transition-all shadow-md disabled:opacity-50"
                            >
                              {calculateScore(cat.id, dice)}
                            </button>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}

                  <tr className="bg-gradient-to-r from-purple-100 to-pink-100 font-bold border-t-2 border-purple-300">
                    <td className="py-2 px-2 text-sm text-gray-800">TOTAL</td>
                    {currentGame.players.map((player, i) => (
                      <td key={i} className="text-center py-2 px-2 text-lg text-purple-600">
                        {getTotalScore(player)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Dice Area - Right Side */}
            <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl p-6 border border-purple-200">
              {!gameOver && myTurn && rollsLeft === 3 && (
                <div className="text-center mb-4 bg-gradient-to-r from-blue-50 to-purple-50 p-3 rounded-xl border border-purple-200">
                  <p className="text-sm font-semibold text-purple-800">Roll dice to start!</p>
                </div>
              )}
              
              {!gameOver && myTurn && rollsLeft < 3 && rollsLeft > 0 && (
                <div className="text-center mb-4 bg-gradient-to-r from-amber-50 to-orange-50 p-3 rounded-xl border border-amber-200">
                  <p className="text-sm font-semibold text-amber-800">Hold dice, then roll or score</p>
                </div>
              )}

              <div className="grid grid-cols-5 gap-2 mb-6">
                {dice.map((value, index) => (
                  <button
                    key={index}
                    onClick={() => toggleHold(index)}
                    disabled={!myTurn || rollsLeft === 3 || gameOver || isRolling}
                    className={`relative aspect-square rounded-xl transition-all ${
                      held[index] 
                        ? 'bg-gradient-to-br from-amber-300 to-yellow-400 shadow-lg scale-105 ring-2 ring-amber-400' 
                        : 'bg-white shadow-md hover:shadow-lg'
                    } ${!myTurn || rollsLeft === 3 || gameOver ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:scale-105'} ${
                      rollingDice[index] ? 'animate-spin' : ''
                    }`}
                    style={{
                      animationDuration: rollingDice[index] ? '0.1s' : undefined
                    }}
                  >
                    <div className={`p-2 ${held[index] ? 'text-white' : 'text-slate-700'}`}>
                      <DiceIcon value={value} />
                    </div>
                    {held[index] && (
                      <div className="absolute -top-1 -right-1 bg-amber-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full shadow-md">
                        ✓
                      </div>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-2 mb-6">
                <span className="text-xs text-gray-600 font-medium">Rolls:</span>
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className={`w-6 h-6 rounded-full transition-all ${
                      i < rollsLeft ? 'bg-gradient-to-br from-purple-500 to-pink-500 shadow-md' : 'bg-gray-200'
                    }`}
                  />
                ))}
              </div>

              <button
                onClick={rollDice}
                disabled={!myTurn || rollsLeft === 0 || gameOver || isRolling || rollInProgress.current}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 px-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all text-lg shadow-lg hover:shadow-xl"
              >
                {rollsLeft === 3 ? '🎲 Roll Dice' : rollsLeft === 0 ? '✓ Choose Category' : `🎲 Roll (${rollsLeft} left)`}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
